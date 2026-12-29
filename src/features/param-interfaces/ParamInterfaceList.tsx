// M06.F08 参数界面维护 — 列表 + Dialog 弹窗（基础 + 关联参数）
//
// 简化版（对齐 nextjs REF ParamInterfaceList.tsx，单 Tab 而非 2 Tab）：
//   - 顶部筛选条（keyword input）
//   - 表格：编码 / 名称 / 版本
//   - 「新建」按钮 → Dialog 弹窗（code + name + description + config JSON）
//   - 编辑/删除同合同模式
//
// 契约形变（ADR-0056）：componentPath/isOfficial/sortOrder 已随契约退役，
// 界面真源 = config 表单结构 schema（{ title?, fields[], computed?, params? }）。
//
// react 仓镜像要点：
//   - data-fn 用静态字面量字符串
//   - 关联参数走 /inspection-parameter-param-interfaces 端点，本批只做主表 CRUD
//
// 后续 batch 增强：2 Tab 多对多关联（基础 / 关联参数）+ 录入卡预览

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
  paramInterfacesCreateParamInterface,
  paramInterfacesDeleteParamInterface,
  paramInterfacesListParamInterfaces,
  paramInterfacesUpdateParamInterface,
} from "@/api/endpoints/param-interfaces/param-interfaces";
import type { ParamInterface } from "@/api/endpoints/model/paramInterface";
import type { CreateParamInterfaceRequest } from "@/api/endpoints/model/createParamInterfaceRequest";
import type { UpdateParamInterfaceRequest } from "@/api/endpoints/model/updateParamInterfaceRequest";
import { ConfirmModal } from "@/components/ConfirmModal";
import { PageLoading } from "@/components/app/page-loading";
import { useI18n } from "@/i18n/use-i18n";
import { pickI18n } from "@/i18n/pick-i18n";

type Mode = { kind: "idle" } | { kind: "create" } | { kind: "edit"; id: string };

interface ParamInterfaceBody {
  code: string;
  name: string;
  description: string;
  configText: string; // 表单结构 schema JSON 字符串
}

const EMPTY_BODY: ParamInterfaceBody = {
  code: "",
  name: "",
  description: "",
  configText: "",
};

/** config JSON 文本 → 契约 config 对象；空串=不传；非法 JSON → null（调用方报错）。 */
function parseConfig(text: string): Record<string, unknown> | null | undefined {
  if (!(text ?? "").trim()) return undefined;
  try {
    const v = JSON.parse(text);
    if (v === null || typeof v !== "object" || Array.isArray(v)) return null;
    return v as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function ParamInterfaceList() {
  const { locale } = useI18n();
  const [items, setItems] = useState<ParamInterface[]>([]);
  const [total, setTotal] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // B6 加载态：首屏即视为加载中（首帧不渲染空表壳；refetch 走 per-widget 加载中）
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ParamInterface | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await paramInterfacesListParamInterfaces({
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
    mode.kind === "edit" ? (items.find((r) => r.code === mode.id) ?? null) : null;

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
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>新建参数界面</DialogTitle>
            <DialogDescription>创建一条参数界面记录（录入卡片模型）。</DialogDescription>
          </DialogHeader>
          <ParamInterfaceFormBody
            onSubmit={async (body) => {
              const config = parseConfig(body.configText);
              if (config === null) {
                toast.error("config 非合法 JSON 对象");
                return;
              }
              const payload: CreateParamInterfaceRequest = {
                code: body.code,
                name: body.name || undefined,
                description: body.description || undefined,
                config,
              };
              try {
                await paramInterfacesCreateParamInterface(payload);
                toast.success("参数界面已创建");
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
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? `编辑参数界面 ${editing.code}` : "编辑参数界面"}
            </DialogTitle>
            <DialogDescription>修改字段后保存。</DialogDescription>
          </DialogHeader>
          {editing && (
            <ParamInterfaceFormBody
              initial={editing}
              onSubmit={async (body) => {
                const config = parseConfig(body.configText);
                if (config === null) {
                  toast.error("config 非合法 JSON 对象");
                  return;
                }
                const payload: UpdateParamInterfaceRequest = {
                  name: body.name || undefined,
                  description: body.description || undefined,
                  config,
                };
                try {
                  await paramInterfacesUpdateParamInterface(editing.code, payload);
                  toast.success("参数界面已更新");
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
        title="删除参数界面"
        message={
          deleteTarget ? `确认删除参数界面 ${deleteTarget.code}？此操作不可撤销。` : ""
        }
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          try {
            await paramInterfacesDeleteParamInterface(target.code);
            toast.success("参数界面已删除");
            await load();
          } catch (err) {
            toast.error((err as Error).message);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <Card className="mt-4">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">参数界面列表（{total || "…"}）</CardTitle>
          {loading && <span className="text-xs text-slate-400">加载中…</span>}
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2 text-left">编码</th>
                <th className="px-4 py-2 text-left">名称</th>
                <th className="px-4 py-2 text-left">版本</th>
                <th className="px-4 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && !loading && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                    （无数据）
                  </td>
                </tr>
              )}
              {items.map((r) => (
                <tr
                  key={r.code}
                  data-fn="M06.F08.I01"
                  className="border-t hover:bg-slate-50"
                >
                  <td className="px-4 py-2 font-mono text-xs">{r.code}</td>
                  {/* refdata-i18n ①数据孪生消费点：name 经 pickI18n 按 locale 取值 */}
                  <td className="px-4 py-2 text-xs">
                    {r.name ? pickI18n(r.name, r.nameI18n, locale) : "—"}
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-500">{r.version}</td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMode({ kind: "edit", id: r.code });
                      }}
                    >
                      编辑
                    </Button>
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
    </>
  );
}

// LoadTrigger（首次挂载触发 load 的子组件）已上移为主组件顶层 useEffect（B6 加载态门控）。
function Header({ onNew }: { onNew: () => void }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <div>
        <h1 className="text-2xl font-semibold">参数界面维护</h1>
        <p className="text-sm text-slate-500">M06.F08 参数界面（录入卡片模型）</p>
      </div>
      {/* @entry M06.F08.I01 新建按钮 */}
      <Button onClick={onNew} data-fn="M06.F08.I01">
        新建参数界面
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

function ParamInterfaceFormBody({
  initial,
  onSubmit,
}: {
  initial?: ParamInterface;
  onSubmit: (body: ParamInterfaceBody) => Promise<void> | void;
}) {
  const [body, setBody] = useState<ParamInterfaceBody>(
    initial
      ? {
          code: initial.code,
          name: initial.name ?? "",
          description: initial.description ?? "",
          configText: initial.config ? JSON.stringify(initial.config, null, 2) : "",
        }
      : EMPTY_BODY,
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-3">
        <div>
          <Label>编码 *</Label>
          <Input
            value={body.code}
            disabled={!!initial}
            onChange={(e) => setBody((b) => ({ ...b, code: e.target.value }))}
          />
        </div>
        <div>
          <Label>名称</Label>
          <Input
            value={body.name}
            onChange={(e) => setBody((b) => ({ ...b, name: e.target.value }))}
          />
        </div>
        <div>
          <Label>描述</Label>
          <Input
            value={body.description}
            onChange={(e) => setBody((b) => ({ ...b, description: e.target.value }))}
          />
        </div>
        <div>
          <Label>表单结构 config（JSON 对象，可空）</Label>
          <textarea
            className="border rounded w-full h-32 px-2 py-1 text-sm font-mono bg-white"
            value={body.configText}
            onChange={(e) => setBody((b) => ({ ...b, configText: e.target.value }))}
          />
        </div>
      </div>
      <DialogFooter>
        {/* @entry M06.F08.I01 表单内保存 */}
        <Button type="button" onClick={() => void onSubmit(body)} data-fn="M06.F08.I01">
          {initial ? "保存" : "创建"}
        </Button>
      </DialogFooter>
    </>
  );
}
