// M03.F01 接样管理 — 流程线第一环节（flowStatus='receiving'）。
//
// UI 模式（对齐 REF nextjs ReceiptList）：
//   - 顶部 flowStatus 三态过滤（全部 / 接样中 / 已提交）+ 关键字
//   - 表格：委托书编号 / 工程名称 / 委托单位 / 检测类别 / 流程状态 / 创建时间 / 操作
//   - 「新建接样」按钮（M03.F01.I02）→ 弹窗创建（M03.F01.I02 复用最简字段）
//   - 「编辑」「删除」按钮（M03.F01.I03）
//   - 「提交」按钮推进状态机 receiving → task_assignment（M03.F01.I04）
//   - 「详情」链接到 /receipts/:id（M03.F09.I01 入口）
//
// react 仓镜像要点：
//   - orval 具名函数（receipts tag）直连契约端点
//   - toast 用 sonner（与 nextjs 一致）
//   - Dialog/Button/Input/Card 都从 @/components/ui 走（shadcn 风格）
//   - data-fn 用静态字面量字符串（M03.F01.I01/I02/I03/I04），L5 静态解析能吃到
//   - submit 流程走阶段 act 端点 POST /api/receipts/receiving/act（M03 全 act 模式：
//     本页是 receiving 阶段队列，提交 = receiving → task_assignment 前进）

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  receiptsActFlowReceiving,
  receiptsCreateReceipt,
  receiptsDeleteReceipt,
  receiptsListReceipts,
  receiptsUpdateReceipt,
} from "@/api/endpoints/receipts/receipts";
import { contractsListContracts } from "@/api/endpoints/contracts/contracts";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";
import type { Contract } from "@/api/endpoints/model/contract";
import { FLOW_STAGE_LABELS } from "@/lib/flow-labels";
import { ConfirmModal } from "@/components/ConfirmModal";
import { PageLoading } from "@/components/app/page-loading";
import { ReceiptFormModal, type ReceiptFormValues } from "./ReceiptFormModal";

type Mode = { kind: "idle" } | { kind: "create" } | { kind: "edit"; id: string };
type FlowFilter = "" | "receiving" | "submitted";

export function ReceiptsList() {
  const [items, setItems] = useState<SampleReceipt[]>([]);
  const [total, setTotal] = useState(0);
  const [flowFilter, setFlowFilter] = useState<FlowFilter>("");
  const [keyword, setKeyword] = useState("");
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // B6 加载态：首屏即视为加载中（首帧不渲染空表壳；refetch 走 per-widget 加载中）
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<SampleReceipt | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);
  // 合同下拉选项（创建接样必选合同——契约 contractId FK 校验，占位字面量必 400）
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [contractsLoading, setContractsLoading] = useState(true);
  // 表单保存中（ReceiptFormModal 保存钮 loading 态）
  const [saving, setSaving] = useState(false);
  const mounted = useRef(false);

  const load = async () => {
    setLoading(true);
    try {
      // 三态过滤：接样中 → flowStatus=receiving；已提交 → flowStatus=task_assignment
      const flowStatus =
        flowFilter === "receiving"
          ? ("receiving" as const)
          : flowFilter === "submitted"
            ? ("task_assignment" as const)
            : undefined;
      const res = await receiptsListReceipts({
        page: 1,
        pageSize: 50,
        flowStatus,
        keyword: keyword || undefined,
      });
      setItems(Array.isArray(res.data?.items) ? res.data.items : []);
      setTotal(typeof res.data?.total === "number" ? res.data.total : 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    contractsListContracts({ page: 1, pageSize: 200 })
      .then((r) => setContracts(Array.isArray(r.data?.items) ? r.data.items : []))
      .catch(() => setContracts([]))
      .finally(() => setContractsLoading(false));
  }, []);

  // 表单初始行：显式持有（create 成功后服务端回传行直接进编辑态，不依赖列表
  // 翻页回查——列表 pageSize=50，新行不必然在第一页）
  const [editingRow, setEditingRow] = useState<SampleReceipt | null>(null);

  // 接样表单全字段提交（nextjs ReceiptList 同款 payload 映射）：
  // create 成功后切进编辑态——内嵌 SampleManagerModal（建样链：
  // ReceiptsList → ReceiptFormModal → (inline) SampleManagerModal → POST samples）
  const handleSubmitValues = async (values: ReceiptFormValues) => {
    setSaving(true);
    try {
      const payload = {
        contractId: values.contractId,
        categoryCode: values.categoryCode,
        commissionCode: values.commissionCode,
        commissionDate: values.commissionDate,
        projectName: values.projectName,
        clientUnit: values.clientUnit,
        buildingUnit: values.buildingUnit,
        supervisorUnit: values.supervisorUnit,
        constructionUnit: values.constructionUnit,
        witnessUnit: values.witnessUnit,
        samplingLocation: values.samplingLocation,
        witness: values.witness,
        witnessPhone: values.witnessPhone,
        inspector: values.inspector,
        inspectorPhone: values.inspectorPhone,
        receivedBy: values.receivedBy,
        sampleSource: values.sampleSource,
        testCategory: values.testCategory,
        retestMode: values.retestMode,
        judgmentBasis: values.judgmentBasis,
        testingBasis: values.testingBasis,
        testParameters: values.testParameters,
        remark: values.remark,
      };
      if (mode.kind === "create") {
        const created = await receiptsCreateReceipt(payload);
        toast.success("接样单已创建");
        setEditingRow(created.data);
        setMode({ kind: "edit", id: created.data.id });
        await load();
      } else if (editingRow) {
        await receiptsUpdateReceipt(editingRow.id, payload);
        toast.success("接样单已更新");
        setMode({ kind: "idle" });
        await load();
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReceipt = async (id: string) => {
    setSubmitting(id);
    try {
      const res = await receiptsActFlowReceiving({
        ids: [id],
        action: "submit",
        operator: "current-user",
      });
      const r = res.data?.[0];
      if (r?.ok) {
        toast.success("接样单已提交到任务安排");
        await load();
      } else {
        toast.error(r?.message ?? "提交失败");
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSubmitting(null);
    }
  };

  // B6 加载态：首次数据到达前整页 PageLoading，不渲染空表壳
  if (loading && items.length === 0) return <PageLoading />;

  return (
    <>
      {/* fix round 1 I-1：新建前必清 editingRow（nextjs ReceiptList 打开新建时
          显式 setEditing(null) 同语义）——否则编辑行 A → 取消 → 新建会把 A 的
          合同/编号/日期全量预填进 create 表单，直接保存造出近似复制单 */}
      <ReceiptsHeader
        onNew={() => {
          setEditingRow(null);
          setMode({ kind: "create" });
        }}
      />

      <ReceiptsFilters
        flowFilter={flowFilter}
        keyword={keyword}
        onFlowFilterChange={setFlowFilter}
        onKeywordChange={setKeyword}
        onSearch={() => void load()}
      />

      {/* 接样表单（全量字段，对齐 nextjs ReceiptFormModal）——edit 态内嵌
          SampleManagerModal（建样链入口）。条件挂载：open=false 时组件自身
          返回 null，但三源字典 fetch 会先跑——空转网络面收进条件挂载内。 */}
      {mode.kind !== "idle" && (
        <ReceiptFormModal
          open
          mode={mode.kind === "edit" ? "edit" : "create"}
          initialValues={editingRow ?? undefined}
          contracts={contracts}
          contractsLoading={contractsLoading}
          loading={saving}
          onSubmit={handleSubmitValues}
          onCancel={() => setMode({ kind: "idle" })}
        />
      )}

      <ConfirmModal
        open={deleteTarget !== null}
        title="删除接样"
        message={
          deleteTarget
            ? `确认删除接样单 ${deleteTarget.commissionCode}？其下样品与检测记录将一并删除。`
            : ""
        }
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          try {
            await receiptsDeleteReceipt(target.id);
            toast.success("接样单已删除");
            await load();
          } catch (err) {
            toast.error((err as Error).message);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <Card className="mt-4">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">接样列表（{total || "…"}）</CardTitle>
          {loading && <span className="text-xs text-slate-400">加载中…</span>}
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2 text-left">委托书编号</th>
                <th className="px-4 py-2 text-left">工程名称</th>
                <th className="px-4 py-2 text-left">委托单位</th>
                <th className="px-4 py-2 text-left">检测类别</th>
                <th className="px-4 py-2 text-left">流程状态</th>
                <th className="px-4 py-2 text-left">创建时间</th>
                <th className="px-4 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    （无数据）
                  </td>
                </tr>
              )}
              {items.map((r) => (
                <tr
                  key={r.id}
                  data-fn="M03.F01.I01"
                  className="border-t hover:bg-slate-50"
                >
                  <td className="px-4 py-2 font-mono text-xs">
                    <Link
                      to={`/receipts/${r.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {r.commissionCode}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{r.projectName ?? "—"}</td>
                  <td className="px-4 py-2">{r.clientUnit ?? "—"}</td>
                  <td className="px-4 py-2">{r.testCategory}</td>
                  <td className="px-4 py-2">
                    <FlowStatusBadge status={r.flowStatus} />
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-500">
                    {r.createdAt?.slice(0, 10) ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {r.flowStatus === "receiving" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleSubmitReceipt(r.id);
                        }}
                        disabled={submitting === r.id}
                        data-fn="M03.F01.I04"
                      >
                        提交
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="ml-2"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingRow(r);
                        setMode({ kind: "edit", id: r.id });
                      }}
                    >
                      编辑
                    </Button>
                    {r.flowStatus === "receiving" && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="ml-2 text-red-600 hover:text-red-700"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(r);
                        }}
                        data-fn="M03.F01.I03"
                      >
                        删除
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </>
  );
}

function ReceiptsHeader({ onNew }: { onNew: () => void }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <div>
        {/* @entry M03.F01.I01 接样管理列表页 */}
        <h1 className="text-2xl font-semibold">接样管理</h1>
        <p className="text-sm text-slate-500">M03.F01 接样单 CRUD 与提交</p>
      </div>
      {/* @entry M03.F01.I02 新建接样按钮 */}
      <Button onClick={onNew} data-fn="M03.F01.I02">
        新建接样
      </Button>
    </div>
  );
}

function ReceiptsFilters({
  flowFilter,
  keyword,
  onFlowFilterChange,
  onKeywordChange,
  onSearch,
}: {
  flowFilter: FlowFilter;
  keyword: string;
  onFlowFilterChange: (v: FlowFilter) => void;
  onKeywordChange: (v: string) => void;
  onSearch: () => void;
}) {
  return (
    <div className="mb-4 flex gap-2">
      <select
        className="border rounded h-9 px-2 text-sm bg-white"
        value={flowFilter}
        onChange={(e) => onFlowFilterChange(e.target.value as FlowFilter)}
      >
        <option value="">全部状态</option>
        <option value="receiving">接样中</option>
        <option value="submitted">已提交</option>
      </select>
      <Input
        className="max-w-sm"
        placeholder="按委托书编号搜索"
        value={keyword}
        onChange={(e) => onKeywordChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSearch();
        }}
      />
      <Button variant="outline" onClick={onSearch}>
        搜索
      </Button>
    </div>
  );
}

function FlowStatusBadge({ status }: { status: SampleReceipt["flowStatus"] }) {
  const label = FLOW_STAGE_LABELS[status] ?? status;
  const color =
    status === "receiving"
      ? "bg-blue-100 text-blue-700"
      : status === "completed"
        ? "bg-green-100 text-green-700"
        : "bg-slate-200 text-slate-600";
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-xs ${color}`}>{label}</span>
  );
}
