import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AxiosResponse } from "axios";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  catalogCreateBrand,
  catalogCreateGrade,
  catalogCreateModel,
  catalogCreateSpec,
  catalogDeleteBrand,
  catalogDeleteGrade,
  catalogDeleteModel,
  catalogDeleteSpec,
  catalogListBrands,
  catalogListGrades,
  catalogListModels,
  catalogListSpecs,
  catalogUpdateBrand,
  catalogUpdateGrade,
  catalogUpdateModel,
  catalogUpdateSpec,
} from "@/api/endpoints/inspection-catalog/inspection-catalog";
import {
  inspectionDictionaryListObjects,
  inspectionDictionaryListSpecialties,
  inspectionDictionaryListSpecialtyObjectLinks,
} from "@/api/endpoints/inspection-dictionary/inspection-dictionary";
import type { InspectionBrand } from "@/api/endpoints/model/inspectionBrand";
import type { InspectionGrade } from "@/api/endpoints/model/inspectionGrade";
import type { InspectionModel } from "@/api/endpoints/model/inspectionModel";
import type { InspectionSpec } from "@/api/endpoints/model/inspectionSpec";
import type { InspectionObject } from "@/api/endpoints/model/inspectionObject";
import type { CreateCatalogEntryRequest } from "@/api/endpoints/model/createCatalogEntryRequest";
import type { UpdateCatalogEntryRequest } from "@/api/endpoints/model/updateCatalogEntryRequest";
import { ConfirmModal } from "@/components/ConfirmModal";
import { PageLoading } from "@/components/app/page-loading";
import { useI18n } from "@/i18n/use-i18n";
import { pickI18n } from "@/i18n/pick-i18n";

const ENTITY_KEY: Record<
  CatalogEndpoint,
  | "dict.entity.models"
  | "dict.entity.specifications"
  | "dict.entity.grades"
  | "dict.entity.brands"
> = {
  "/models": "dict.entity.models",
  "/specifications": "dict.entity.specifications",
  "/grades": "dict.entity.grades",
  "/brands": "dict.entity.brands",
};

/** 型号/规格/等级/牌号 通用行结构（4 个 InspectionModel/Spec/Grade/Brand 同构，code 为主键）。 */
type CatalogRow = InspectionModel | InspectionSpec | InspectionGrade | InspectionBrand;

/** 码表资源端点（与页路由一一对应；data-testid `${endpoint}-list` 依赖这些字面量）。 */
type CatalogEndpoint = "/models" | "/specifications" | "/grades" | "/brands";

interface CatalogResource {
  list(params: {
    page?: number;
    pageSize?: number;
    inspectionObjectCode?: string;
  }): Promise<AxiosResponse<{ items: CatalogRow[] }>>;
  create(req: CreateCatalogEntryRequest): Promise<AxiosResponse<CatalogRow>>;
  update(
    code: string,
    req: UpdateCatalogEntryRequest,
  ): Promise<AxiosResponse<CatalogRow>>;
  remove(code: string): Promise<AxiosResponse<void>>;
}

/** 检测专项（树父节点；中文 UI「检测专项」，类型沿用契约命名） */
interface SpecialtyLite {
  code: string;
  name: string;
  sortOrder?: number;
}

/** 检测专项 ↔ 检测项目 关联行（树父子归属真源，M06.F02.I05） */
interface SpecialtyObjectLinkLite {
  inspectionSpecialtyCode: string;
  inspectionObjectCode: string;
}

/** 无关联归属的项目落的兜底分组编码（不会与真实专项 code 撞） */
const UNLINKED_GROUP = "__unlinked";

const CATALOG_RESOURCE: Record<CatalogEndpoint, CatalogResource> = {
  "/models": {
    list: catalogListModels,
    create: catalogCreateModel,
    update: catalogUpdateModel,
    remove: catalogDeleteModel,
  },
  "/specifications": {
    list: catalogListSpecs,
    create: catalogCreateSpec,
    update: catalogUpdateSpec,
    remove: catalogDeleteSpec,
  },
  "/grades": {
    list: catalogListGrades,
    create: catalogCreateGrade,
    update: catalogUpdateGrade,
    remove: catalogDeleteGrade,
  },
  "/brands": {
    list: catalogListBrands,
    create: catalogCreateBrand,
    update: catalogUpdateBrand,
    remove: catalogDeleteBrand,
  },
};

interface Props {
  /** 码表资源端点：/models /specifications /grades /brands */
  endpoint: CatalogEndpoint;
  title: string;
  hint?: string;
  /** 功能 ID（用于 data-fn 入口标记），格式 Mxx.Fyy.Izz */
  dataFn?: string;
  /** 新建按钮 data-fn */
  createDataFn?: string;
  /** 编辑按钮 data-fn */
  editDataFn?: string;
  /** 删除按钮 data-fn */
  deleteDataFn?: string;
}

// @entry M04.F06.I01
// @entry M04.F07.I01
// @entry M04.F08.I01
// @entry M04.F09.I01
/**
 * 4 码表通用页（M04.F06/F07/F08/F09 I01）：
 * 左侧检测项目树（一级）+ 右侧可拖拽排序的列表。
 * 拖拽行后 PUT 持久化 sortOrder；新建项 sortOrder 自动续号。
 * orval catalog tag（code 主键：PUT/DELETE /api/catalog/{resource}/{code}）。
 */
export function CategoryDictList({
  endpoint,
  title,
  hint,
  dataFn,
  createDataFn,
  editDataFn,
  deleteDataFn,
}: Props) {
  const { t } = useI18n();
  const [objects, setObjects] = useState<InspectionObject[]>([]);
  // 2026-12-09 人裁（1.B⑫ batch 2 镜像 nextjs 28fc8bb）：左树两级化——
  // 父节点=检测专项，叶子=检测项目（父子归属真源=specialty-object 关联表；
  // 无关联项目落「未分类」兜底组）
  const [specialties, setSpecialties] = useState<SpecialtyLite[]>([]);
  const [links, setLinks] = useState<SpecialtyObjectLinkLite[]>([]);
  // 展开集合（null=尚未初始化，首渲全展开）
  const [expanded, setExpanded] = useState<Set<string> | null>(null);
  // 节点计数（key=项目 code）：叶=该项目当前码表条目数，父=子叶之和。
  // 计数来自全量拉一次 catalog 列表（契约语义「仅回显不切片」返回全量）
  const [counts, setCounts] = useState<Record<string, number>>({});
  // B6 加载态：检测项目树未就绪也视为整页加载中（树与列表都到齐才出界面）
  const [objectsReady, setObjectsReady] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [list, setList] = useState<CatalogRow[]>([]);
  // B6 加载态：首屏即视为加载中（首帧不渲染空表壳；refetch 走 per-widget 加载中）
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogRow | null>(null);
  const [formObject, setFormObject] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formName, setFormName] = useState("");
  const [formRemark, setFormRemark] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CatalogRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  const resource = CATALOG_RESOURCE[endpoint];
  // 过期响应守卫计数器：fetchList 每次发起自增，响应只有 seq 等于当前值才允许写状态
  const fetchSeq = useRef(0);

  useEffect(() => {
    // 树三源并行：项目 / 专项 / 专项↔项目关联。任一失败都不静默——
    // 树结构缺源即整树不可信，禁降级成残树假象（正典 28fc8bb 同款）
    Promise.all([
      inspectionDictionaryListObjects({ page: 1, pageSize: 200 }),
      inspectionDictionaryListSpecialties({ page: 1, pageSize: 200 }),
      inspectionDictionaryListSpecialtyObjectLinks(),
    ])
      .then(([objRes, spRes, linkRes]) => {
        const items = [...(objRes.data?.items ?? [])];
        // 检测项目按 sortOrder 升序展示
        items.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        setObjects(items);
        const sps: SpecialtyLite[] = [...(spRes.data?.items ?? [])];
        sps.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
        setSpecialties(sps);
        setLinks([...(linkRes.data?.items ?? [])]);
        // 默认选中第一个
        setSelectedCode((prev) => prev ?? items[0]?.code ?? null);
      })
      .catch(() => {})
      .finally(() => setObjectsReady(true));
  }, []);

  // 节点计数：全量拉当前码表一次，按 inspectionObjectCode 归堆。
  // 2026-12-02 用户报「数字统计不准确」修正（正典 28fc8bb）：禁带 pageSize——
  // rules catalog 列表是 LIMIT/OFFSET 真切片（pageSize 缺省=total 才回全量），
  // 硬传 200 会把首屏 200 行之外的条目全部漏计（等级 402 行实测截断）。
  // 失败走软降级（无计数徽标），不拦列表主链路——计数是辅助信息非门控数据。
  const fetchCounts = useCallback(async () => {
    try {
      const res = await resource.list({ page: 1 });
      const next: Record<string, number> = {};
      for (const it of res.data?.items ?? []) {
        const oc = (it as CatalogRow & { inspectionObjectCode?: string })
          .inspectionObjectCode;
        if (oc) next[oc] = (next[oc] ?? 0) + 1;
      }
      setCounts(next);
    } catch {
      // 软降级：计数缺失不清空旧值（保存/删除后的 refetch 失败不应闪掉计数）
    }
  }, [resource]);

  useEffect(() => {
    fetchCounts();
  }, [fetchCounts]);

  const selectedObject = useMemo(
    () => objects.find((o) => o.code === selectedCode) ?? null,
    [objects, selectedCode],
  );

  // 树分组：父=专项（sortOrder 升序），叶=关联到该专项的项目（对象自身
  // inspectionSpecialtyCode 兜底并入；跨专项多关联项目在每个父下都出现）。
  // 无任何归属的项目落「未分类」兜底组（排末尾），节点不丢。
  const groups = useMemo(() => {
    const bySp = new Map<string, InspectionObject[]>();
    const grouped = new Set<string>();
    for (const sp of specialties) bySp.set(sp.code, []);
    for (const o of objects) {
      const spCodes = new Set(
        links
          .filter((l) => l.inspectionObjectCode === o.code)
          .map((l) => l.inspectionSpecialtyCode),
      );
      if (!o.code || !spCodes.size) {
        // 关联表未覆盖时回退对象自带的专项字段
        const own = (o as InspectionObject & { inspectionSpecialtyCode?: string })
          .inspectionSpecialtyCode;
        if (own && bySp.has(own)) spCodes.add(own);
      }
      for (const sc of spCodes) {
        bySp.get(sc)!.push(o);
        grouped.add(o.code);
      }
    }
    const out: Array<{
      code: string;
      name: string;
      objects: InspectionObject[];
      total: number;
    }> = specialties.map((sp) => {
      const members = bySp.get(sp.code)!;
      return {
        code: sp.code,
        name: sp.name,
        objects: members,
        total: members.reduce((s, o) => s + (counts[o.code] ?? 0), 0),
      };
    });
    const unlinked = objects.filter((o) => !grouped.has(o.code));
    if (unlinked.length > 0) {
      out.push({
        code: UNLINKED_GROUP,
        name: t("dict.unlinked"),
        objects: unlinked,
        total: unlinked.reduce((s, o) => s + (counts[o.code] ?? 0), 0),
      });
    }
    return out;
  }, [specialties, objects, links, counts, t]);

  // 展开集合初始化：首拿到分组即全展开（节点可见性与旧平铺行为等价）
  useEffect(() => {
    if (expanded === null && groups.length > 0) {
      setExpanded(new Set(groups.map((g) => g.code)));
    }
  }, [groups, expanded]);

  const toggleGroup = (code: string) => {
    setExpanded((prev) => {
      const next = new Set(prev ?? groups.map((g) => g.code));
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const fetchList = useCallback(async () => {
    if (!selectedCode) {
      setList([]);
      // B6 加载态：loading 初值改 true 后，无选中对象分支也必须落定，避免整页加载态卡死
      setLoading(false);
      return;
    }
    // 过期响应守卫：树默认选中（objects 载入触发）与用户点击选中两次 list
    // 请求并发，真链路下响应乱序——先发的旧选中响应后到会把新选中行冲回
    // 旧值（rules-直连镜像批 2026-12-03 L4 在册红实证：点「钢筋」后 P2 行先
    // 渲染、被迟到的水泥空响应覆盖，牌号锚永久消失）。seq 落后的响应（含
    // finally 的 loading 落定）一律丢弃，只有最新请求有权写状态。
    // —— DataEntryPage dirtyKeys 同族竞态先例（e2e AC-4）。
    const seq = ++fetchSeq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await resource.list({
        page: 1,
        pageSize: 200,
        inspectionObjectCode: selectedCode,
      });
      if (seq !== fetchSeq.current) return;
      const items = [...(res.data?.items ?? [])];
      items.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      setList(items);
    } catch (e: unknown) {
      if (seq !== fetchSeq.current) return;
      setError(e instanceof Error ? e.message : t("common.loadFailed"));
    } finally {
      if (seq === fetchSeq.current) setLoading(false);
    }
  }, [resource, selectedCode, t]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // @entry M04.F06.I02
  // @entry M04.F07.I02
  // @entry M04.F08.I02
  // @entry M04.F09.I02
  const openCreate = () => {
    setEditing(null);
    setFormObject(selectedCode ?? objects[0]?.code ?? "");
    setFormCode("");
    setFormName("");
    setFormRemark("");
    setFormOpen(true);
  };

  const openEdit = (item: CatalogRow) => {
    setEditing(item);
    setFormObject(item.inspectionObjectCode ?? "");
    setFormCode(item.code);
    setFormName(item.name);
    setFormRemark(item.remark ?? "");
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!formObject || !formName.trim()) return;
    // code 留空走后端 coerce 生成（nextjs 同款；契约 CreateCatalogEntryRequest
    // 的 code 必填由 coerce 兜住，弹窗不设前置守卫——三端 spec 不填代码字段）
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await resource.update(editing.code, {
          name: formName.trim(),
          remark: formRemark,
        });
      } else {
        await resource.create({
          code: formCode.trim(),
          inspectionObjectCode: formObject,
          name: formName.trim(),
          remark: formRemark,
        });
      }
      setFormOpen(false);
      await fetchList();
      await fetchCounts();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      setError(msg ?? t("common.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  // @entry M04.F06.I04
  // @entry M04.F07.I04
  // @entry M04.F08.I04
  // @entry M04.F09.I03
  // @entry M04.F09.I04
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await resource.remove(deleteTarget.code);
      setDeleteTarget(null);
      await fetchList();
      await fetchCounts();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      setError(msg ?? t("common.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  };

  // 拖拽结束时：交换前端顺序 + 并行 PUT 所有受影响项的 sortOrder（code 寻址）
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = list.findIndex((i) => i.code === active.id);
    const newIndex = list.findIndex((i) => i.code === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(list, oldIndex, newIndex);
    setList(next); // 立即反馈
    try {
      await Promise.all(
        next.map((item, idx) =>
          resource.update(item.code, { sortOrder: (idx + 1) * 10 }),
        ),
      );
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      setError(msg ?? t("dict.sortSaveFailed"));
      // 失败时回滚到服务端顺序
      await fetchList();
    }
  };

  // B6 加载态：检测项目树 + 码表列表都到齐才出界面（loading 由 loading init true 覆盖
  // 首载，objectsReady 覆盖树未就绪窗口；二者任一未定且列表为空 → 整页加载态）
  if ((loading || !objectsReady) && list.length === 0) return <PageLoading />;

  return (
    <div className="flex flex-col flex-1 min-h-0" data-fn={dataFn}>
      <div className="flex items-center justify-between flex-shrink-0">
        <div>
          <h2 className="text-2xl font-bold">{title}</h2>
          {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
        </div>
        <button
          onClick={openCreate}
          data-fn={createDataFn}
          disabled={!selectedCode && objects.length === 0}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {t("common.new")}
        </button>
      </div>

      {error && (
        <div role="alert" className="text-red-600 text-sm bg-red-50 p-2 rounded">
          {error}
        </div>
      )}

      <div className="grid grid-cols-[240px_1fr] gap-4 flex-1 min-h-0">
        {/* 左侧：检测专项→检测项目 两级树（2026-12-09 人裁 1.B⑫ batch 2） */}
        <aside className="bg-white rounded shadow overflow-hidden flex flex-col min-h-0">
          <div className="px-3 py-2 text-xs font-semibold text-gray-500 bg-gray-50 border-b shrink-0">
            {t("dict.objectsHeader")}
          </div>
          <ul className="flex-1 overflow-y-auto min-h-0">
            {groups.length === 0 && (
              <li className="px-3 py-4 text-sm text-gray-400 text-center">
                {t("dict.noObjects")}
              </li>
            )}
            {groups.map((g) => {
              const open = expanded === null || expanded.has(g.code);
              return (
                <li key={g.code}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(g.code)}
                    data-testid={`tree-node-${g.code}`}
                    className="w-full text-left px-3 py-2 text-sm flex items-center gap-1 bg-gray-50 hover:bg-gray-100 text-gray-800 font-medium"
                  >
                    <span className="text-gray-400">{open ? "▾" : "▸"}</span>
                    <span className="truncate">{g.name}</span>
                    <span
                      data-testid={`tree-count-${g.code}`}
                      className="ml-auto text-xs text-gray-400 tabular-nums"
                    >
                      {g.total}
                    </span>
                  </button>
                  {open && (
                    <ul>
                      {g.objects.map((o) => {
                        const active = o.code === selectedCode;
                        return (
                          <li key={`${g.code}-${o.code}`}>
                            <button
                              type="button"
                              onClick={() => setSelectedCode(o.code)}
                              data-testid={`tree-node-${o.code}`}
                              className={`w-full text-left pl-6 pr-3 py-2 text-sm flex items-center gap-1 ${
                                active
                                  ? "bg-blue-50 text-blue-700 font-medium border-l-2 border-blue-600"
                                  : "hover:bg-gray-50 text-gray-700 border-l-2 border-transparent"
                              }`}
                            >
                              <span className="truncate">{o.name}</span>
                              <span
                                data-testid={`tree-count-${o.code}`}
                                className="ml-auto text-xs text-gray-400 tabular-nums"
                              >
                                {counts[o.code] ?? 0}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </aside>

        {/* 右侧：可拖拽列表 */}
        <section className="bg-white rounded shadow overflow-hidden flex flex-col min-h-0">
          <div className="px-3 py-2 text-xs font-semibold text-gray-500 bg-gray-50 border-b flex items-center justify-between shrink-0">
            <span>
              {selectedObject ? (
                <>
                  <span className="text-gray-400">▸</span> {selectedObject.name}
                </>
              ) : (
                t("dict.selectObject")
              )}
            </span>
            {list.length > 1 && (
              <span className="text-gray-400 font-normal">{t("dict.dragToSort")}</span>
            )}
          </div>

          {loading && list.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-gray-400">
              {t("common.loadingDots")}
            </div>
          )}
          {!loading && list.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-gray-400">
              {selectedCode ? t("dict.noData") : t("dict.selectObjectFirst")}
            </div>
          )}

          {list.length > 0 && (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={list.map((i) => i.code)}
                strategy={verticalListSortingStrategy}
              >
                <ul
                  data-testid={`${String(endpoint)}-list`}
                  className="flex-1 overflow-y-auto"
                >
                  {list.map((item) => (
                    <SortableRow
                      key={item.code}
                      item={item}
                      editDataFn={editDataFn}
                      deleteDataFn={deleteDataFn}
                      onEdit={openEdit}
                      onDelete={(it) => setDeleteTarget(it)}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}
        </section>
      </div>

      <ConfirmModal
        open={formOpen}
        title={t(editing ? "dict.dialog.edit" : "dict.dialog.create", {
          entity: t(ENTITY_KEY[endpoint]),
        })}
        widthClass="w-[768px]"
        message={
          <div className="space-y-3 text-left text-sm">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {t("dict.objectField")}
              </label>
              <select
                value={formObject}
                onChange={(e) => setFormObject(e.target.value)}
                disabled={Boolean(editing)}
                className="w-full border rounded px-2 py-1.5 disabled:bg-gray-100"
              >
                {objects.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {t("dict.code")}
              </label>
              <input
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                disabled={Boolean(editing)}
                className="w-full border rounded px-2 py-1.5 disabled:bg-gray-100 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {t("dict.name")}
              </label>
              <input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full border rounded px-2 py-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {t("dict.remark")}
              </label>
              {/* 2026-12-02 用户指令「备注改成多行，对话框宽一点」（正典 28fc8bb）
                  ——溯源备注长，input 换 textarea 多行 + 弹窗 w-[768px] 加宽 */}
              <textarea
                value={formRemark}
                onChange={(e) => setFormRemark(e.target.value)}
                rows={4}
                className="w-full border rounded px-2 py-1.5 resize-y"
              />
            </div>
          </div>
        }
        confirmText={t("common.save")}
        loading={saving}
        onConfirm={handleSave}
        onCancel={() => setFormOpen(false)}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        title={t("dict.deleteTitle")}
        message={t("dict.deleteMessage", { name: deleteTarget?.name ?? "" })}
        confirmText={t("common.confirm")}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

/** 拖拽行：左把手 + 排序号 + 名称 + 备注 + 操作 */
function SortableRow({
  item,
  editDataFn,
  deleteDataFn,
  onEdit,
  onDelete,
}: {
  item: CatalogRow;
  editDataFn?: string;
  deleteDataFn?: string;
  onEdit: (item: CatalogRow) => void;
  onDelete: (item: CatalogRow) => void;
}) {
  const { t, locale } = useI18n();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: item.code,
    });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      data-testid={`row-${item.code}`}
      className={`flex items-center border-b last:border-b-0 px-3 py-2 text-sm bg-white ${
        isDragging ? "shadow-md z-10 relative" : "hover:bg-gray-50"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={t("dict.dragHandle")}
        data-testid={`drag-handle-${item.code}`}
        className="cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 mr-2 select-none"
      >
        ⋮⋮
      </button>
      <span
        className="w-12 text-center text-xs text-gray-500 tabular-nums"
        data-testid={`sort-${item.code}`}
      >
        {item.sortOrder ?? "-"}
      </span>
      <span className="flex-1 truncate">
        {/* refdata-i18n ①数据孪生消费点：name/remark 经 pickI18n 按当前 locale 取值 */}
        {pickI18n(item.name, item.nameI18n, locale)}
      </span>
      <span className="flex-1 text-gray-500 truncate text-xs">
        {item.remark ? pickI18n(item.remark, item.remarkI18n, locale) : ""}
      </span>
      <div className="space-x-2">
        <button
          onClick={() => onEdit(item)}
          data-fn={editDataFn}
          className="px-2 py-1 text-blue-600 hover:underline"
        >
          {t("common.edit")}
        </button>
        <button
          onClick={() => onDelete(item)}
          data-fn={deleteDataFn}
          className="px-2 py-1 text-red-600 hover:underline"
        >
          {t("common.delete")}
        </button>
      </div>
    </li>
  );
}

export default CategoryDictList;
