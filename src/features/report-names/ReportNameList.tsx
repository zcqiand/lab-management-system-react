// M06.F07 报告名称维护 — 列表 + Dialog 弹窗（基础信息）
//
// 简化版（对齐 nextjs REF ReportNameList.tsx，单 Tab 而非 5 Tab）：
//   - 顶部筛选条（keyword input）
//   - 表格：编码 / 简称 / 全称 / 模板路径 / 描述 / 排序
//   - 「新建」按钮 → Dialog 弹窗（基础信息）
//   - 编辑/删除同合同模式
//
// 契约形变：InspectionReportName.extFields 已随 ExtFieldDef 退役——样品扩展属性
// 界面真源改为报告名称界面（report-name-interfaces，schema 驱动），维护页另批。
//
// react 仓镜像要点：
//   - data-fn 用静态字面量字符串
//   - 全表简单保存到后端
//
// 后续 batch 增强：5 Tab 多对多关联（基础 / 项目 / 标准 / 参数）+ 报告名称界面维护

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  reportNamesCreateReportName,
  reportNamesDeleteReportName,
  reportNamesListReportNames,
  reportNamesUpdateReportName,
} from "@/api/endpoints/report-names/report-names";
import { ReportNameLinkDialog } from "@/features/report-names/ReportNameLinkDialog";
import { ReportNamePreviewModal } from "@/features/inspection-capability/ReportNamePreviewModal";
import type { InspectionReportName } from "@/api/endpoints/model/inspectionReportName";
import { ConfirmModal } from "@/components/ConfirmModal";
import { PageLoading } from "@/components/app/page-loading";
import { useI18n } from "@/i18n/use-i18n";
import { pickI18n } from "@/i18n/pick-i18n";

type Mode = { kind: "idle" } | { kind: "create" } | { kind: "edit"; code: string };

interface ReportNameBody {
  code: string;
  name: string;
  fullName?: string;
  templatePath?: string;
  description?: string;
  sortOrder: number;
}

const EMPTY_BODY: ReportNameBody = {
  code: "",
  name: "",
  fullName: "",
  templatePath: "",
  description: "",
  sortOrder: 0,
};

export function ReportNameList() {
  const { locale } = useI18n();
  const [items, setItems] = useState<InspectionReportName[]>([]);
  const [total, setTotal] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // B6 加载态：首屏即视为加载中（首帧不渲染空表壳；refetch 走 per-widget 加载中）
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<InspectionReportName | null>(null);
  // M06.F07.I02 报告名称↔标准/参数关联弹窗
  const [linking, setLinking] = useState<InspectionReportName | null>(null);
  // 界面预览（M06.F09.I02，Task 4 解禁接线）：样品界面 + 参数界面两段堆叠只读渲染
  const [previewRow, setPreviewRow] = useState<InspectionReportName | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await reportNamesListReportNames({
        page: 1,
        pageSize: 50,
        keyword: keyword || undefined,
      });
      setItems(res.data?.items ?? []);
      setTotal(res.data?.total ?? 0);
    } finally {
      setLoading(false);
    }
  };

  // B6 加载态：首屏取数触发器上移到门控之前（原 LoadTrigger 渲染在门控后的
  // JSX 里，整页加载态时它不挂载，load 永远不会触发 —— 死锁）。
  const loadTriggered = useRef(false);
  useEffect(() => {
    if (!loadTriggered.current) {
      loadTriggered.current = true;
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const editing =
    mode.kind === "edit" ? (items.find((r) => r.code === mode.code) ?? null) : null;

  // B6 加载态：首次数据到达前整页 PageLoading，不渲染空表壳
  if (loading && items.length === 0) return <PageLoading />;

  return (
    <>
      <Header onNew={() => setMode({ kind: "create" })} />
      <Filters
        keyword={keyword}
        onKeywordChange={setKeyword}
        onSearch={() => void load()}
      />

      <Dialog
        open={mode.kind === "create"}
        onOpenChange={(open) => {
          if (!open) setMode({ kind: "idle" });
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>新建报告名称</DialogTitle>
            <DialogDescription>创建一条报告名称记录。</DialogDescription>
          </DialogHeader>
          <ReportNameFormBody
            onSubmit={async (body) => {
              try {
                await reportNamesCreateReportName(toPayload(body));
                toast.success("报告名称已创建");
                setMode({ kind: "idle" });
                await load();
              } catch (err) {
                toast.error((err as Error).message);
              }
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={mode.kind === "edit"}
        onOpenChange={(open) => {
          if (!open) setMode({ kind: "idle" });
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? `编辑报告名称 ${editing.code}` : "编辑报告名称"}
            </DialogTitle>
            <DialogDescription>修改字段后保存。</DialogDescription>
          </DialogHeader>
          {editing && (
            <ReportNameFormBody
              initial={editing}
              onSubmit={async (body) => {
                try {
                  await reportNamesUpdateReportName(editing.code, toPayload(body));
                  toast.success("报告名称已更新");
                  setMode({ kind: "idle" });
                  await load();
                } catch (err) {
                  toast.error((err as Error).message);
                }
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmModal
        open={deleteTarget !== null}
        title="删除报告名称"
        message={
          deleteTarget ? `确认删除报告名称 ${deleteTarget.code}？此操作不可撤销。` : ""
        }
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          try {
            await reportNamesDeleteReportName(target.code);
            toast.success("报告名称已删除");
            await load();
          } catch (err) {
            toast.error((err as Error).message);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <Card className="mt-4">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">报告名称列表（{total || "…"}）</CardTitle>
          {loading && <span className="text-xs text-slate-400">加载中…</span>}
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2 text-left">编码</th>
                <th className="px-4 py-2 text-left">简称</th>
                <th className="px-4 py-2 text-left">全称</th>
                <th className="px-4 py-2 text-left">模板</th>
                <th className="px-4 py-2 text-left">排序</th>
                <th className="px-4 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    （无数据）
                  </td>
                </tr>
              )}
              {items.map((r) => (
                <tr
                  key={r.code}
                  data-fn="M06.F07.I01"
                  className="border-t hover:bg-slate-50"
                >
                  <td className="px-4 py-2 font-mono text-xs">{r.code}</td>
                  {/* refdata-i18n ①数据孪生消费点：name/fullName 经 pickI18n 按 locale 取值 */}
                  <td className="px-4 py-2">{pickI18n(r.name, r.nameI18n, locale)}</td>
                  <td className="px-4 py-2">
                    {r.fullName ? pickI18n(r.fullName, r.fullNameI18n, locale) : "—"}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs">{r.templatePath ?? "—"}</td>
                  <td className="px-4 py-2 text-xs text-slate-500">{r.sortOrder}</td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLinking(r);
                      }}
                      data-fn="M06.F07.I02"
                    >
                      关联
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="ml-2"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMode({ kind: "edit", code: r.code });
                      }}
                    >
                      编辑
                    </Button>
                    {/* 预览（M06.F09.I02）：Task 4 解禁接线——两段堆叠只读预览 */}
                    <button
                      type="button"
                      className="ml-2 text-blue-600 hover:underline"
                      data-fn="M06.F09.I02"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewRow(r);
                      }}
                    >
                      预览
                    </button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="ml-2 text-red-600 hover:text-red-700"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(r);
                      }}
                    >
                      删除
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* M06.F07.I02 报告名称↔标准/参数关联弹窗 */}
      {linking && (
        <ReportNameLinkDialog
          open={linking !== null}
          onOpenChange={(o) => {
            if (!o) setLinking(null);
          }}
          reportNameCode={linking.code}
          reportNameLabel={linking.name}
          onChanged={() => void load()}
        />
      )}

      {/* 界面预览弹窗（M06.F09.I02）：样品界面 + 参数界面两段堆叠只读渲染 */}
      {previewRow && (
        <ReportNamePreviewModal
          code={previewRow.code}
          name={previewRow.name}
          onClose={() => setPreviewRow(null)}
        />
      )}
    </>
  );
}

// LoadTrigger（首次挂载触发 load 的子组件）已上移为主组件顶层 useEffect（B6 加载态门控）。
function Header({ onNew }: { onNew: () => void }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <div>
        <h1 className="text-2xl font-semibold">报告名称维护</h1>
        <p className="text-sm text-slate-500">M06.F07 报告名称维护</p>
      </div>
      {/* @entry M06.F07.I01 新建按钮（按报告名称主入口） */}
      <Button onClick={onNew} data-fn="M06.F07.I01">
        新建报告名称
      </Button>
    </div>
  );
}

function Filters({
  keyword,
  onKeywordChange,
  onSearch,
}: {
  keyword: string;
  onKeywordChange: (v: string) => void;
  onSearch: () => void;
}) {
  return (
    <div className="mb-4 flex gap-2">
      <Input
        className="max-w-sm"
        placeholder="按编码 / 名称搜索"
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

function toPayload(body: ReportNameBody) {
  return {
    code: body.code,
    name: body.name,
    fullName: body.fullName || undefined,
    templatePath: body.templatePath || undefined,
    description: body.description || undefined,
    sortOrder: body.sortOrder,
  };
}

function ReportNameFormBody({
  initial,
  onSubmit,
}: {
  initial?: InspectionReportName;
  onSubmit: (body: ReportNameBody) => Promise<void> | void;
}) {
  const [body, setBody] = useState<ReportNameBody>(
    initial
      ? {
          code: initial.code,
          name: initial.name,
          fullName: initial.fullName,
          templatePath: initial.templatePath,
          description: initial.description,
          sortOrder: initial.sortOrder,
        }
      : EMPTY_BODY,
  );

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto">
        <div>
          <Label>编码 *</Label>
          <Input
            value={body.code}
            onChange={(e) => setBody((b) => ({ ...b, code: e.target.value }))}
          />
        </div>
        <div>
          <Label>简称 *</Label>
          <Input
            value={body.name}
            onChange={(e) => setBody((b) => ({ ...b, name: e.target.value }))}
          />
        </div>
        <div>
          <Label>全称</Label>
          <Input
            value={body.fullName ?? ""}
            onChange={(e) => setBody((b) => ({ ...b, fullName: e.target.value }))}
          />
        </div>
        <div>
          <Label>模板路径</Label>
          <Input
            value={body.templatePath ?? ""}
            onChange={(e) => setBody((b) => ({ ...b, templatePath: e.target.value }))}
          />
        </div>
        <div>
          <Label>排序</Label>
          <Input
            type="number"
            value={body.sortOrder}
            onChange={(e) =>
              setBody((b) => ({ ...b, sortOrder: Number(e.target.value) || 0 }))
            }
          />
        </div>
        <div className="md:col-span-2">
          <Label>描述</Label>
          <Input
            value={body.description ?? ""}
            onChange={(e) => setBody((b) => ({ ...b, description: e.target.value }))}
          />
        </div>
      </div>
      <DialogFooter>
        {/* @entry M06.F07.I01 表单内保存（共用） */}
        <Button type="button" onClick={() => void onSubmit(body)} data-fn="M06.F07.I01">
          {initial ? "保存" : "创建"}
        </Button>
      </DialogFooter>
    </>
  );
}
