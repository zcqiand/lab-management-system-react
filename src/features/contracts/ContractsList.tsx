// M02.F01 合同管理 — 列表 + Dialog 弹窗（新建/编辑）+ 行内删除
//
// UI 模式（对齐 REF nextjs ContractsPage）：
//   - 顶部筛选条（status select / keyword input）
//   - 表格：合同编号 / 项目名称 / 委托单位 / 见证人 / 状态 / 签订日期
//   - 「新建」按钮 → Dialog 弹窗（覆盖在表格之上）
//   - 编辑按钮 → Dialog 弹窗（预填该行）
//   - 删除按钮 → confirm + 调 DELETE
//
// react 仓镜像要点：
//   - orval 具名函数（contracts tag）直连契约端点
//   - toast 用 sonner（与 nextjs 一致）
//   - Dialog/Button/Input/Card 都从 @/components/ui 走（shadcn 风格）
//   - data-fn 用静态字面量字符串（M02.F01.I01/I02/I03），L5 静态解析能吃到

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
  contractsCreateContract,
  contractsDeleteContract,
  contractsListContracts,
  contractsUpdateContract,
} from "@/api/endpoints/contracts/contracts";
import type { Contract } from "@/api/endpoints/model/contract";
import type { ContractStatus } from "@/api/endpoints/model/contractStatus";
import { ConfirmModal } from "@/components/ConfirmModal";
import { PageLoading } from "@/components/app/page-loading";
import { pickI18n } from "@/i18n/pick-i18n";
import { useI18n } from "@/i18n/use-i18n";

type Mode = { kind: "idle" } | { kind: "create" } | { kind: "edit"; id: string };

type ContractBody = Omit<Contract, "id" | "tenantId" | "createdAt" | "updatedAt">;

const EMPTY_BODY: ContractBody = {
  contractCode: "",
  clientUnit: "",
  projectName: "",
  constructionUnit: "",
  witnessUnit: "",
  witness: "",
  status: "active",
};

export function ContractsList() {
  const { t, locale } = useI18n();
  const [items, setItems] = useState<Contract[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("");
  const [keyword, setKeyword] = useState("");
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // B6 加载态：首屏即视为加载中（首帧不渲染空表壳；refetch 走 per-widget 加载中）
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Contract | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await contractsListContracts({
        page: 1,
        pageSize: 50,
        status: (status || undefined) as ContractStatus | undefined,
        keyword: keyword || undefined,
      });
      setItems(Array.isArray(res.data?.items) ? res.data.items : []);
      setTotal(typeof res.data?.total === "number" ? res.data.total : 0);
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
    mode.kind === "edit" ? (items.find((c) => c.id === mode.id) ?? null) : null;

  // B6 加载态：首次数据到达前整页 PageLoading，不渲染空表壳
  if (loading && items.length === 0) return <PageLoading />;

  return (
    <>
      <ContractsHeader onNew={() => setMode({ kind: "create" })} />

      <ContractsFilters
        status={status}
        keyword={keyword}
        onStatusChange={setStatus}
        onKeywordChange={setKeyword}
        onSearch={() => void load()}
      />

      <Dialog
        open={mode.kind === "create"}
        onOpenChange={(open) => {
          if (!open) setMode({ kind: "idle" });
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("contracts.createTitle")}</DialogTitle>
            <DialogDescription>{t("contracts.createDesc")}</DialogDescription>
          </DialogHeader>
          <ContractFormBody
            onSubmit={async (body) => {
              try {
                await contractsCreateContract(body);
                toast.success(t("contracts.toastCreated"));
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
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? t("contracts.editTitleWithCode", {
                    code: editing.contractCode,
                  })
                : t("contracts.editTitle")}
            </DialogTitle>
            <DialogDescription>{t("contracts.editDesc")}</DialogDescription>
          </DialogHeader>
          {editing && (
            <ContractFormBody
              initial={editing}
              onSubmit={async (body) => {
                try {
                  await contractsUpdateContract(editing.id, body);
                  toast.success(t("contracts.toastUpdated"));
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
        title={t("contracts.deleteTitle")}
        message={
          deleteTarget
            ? t("contracts.deleteConfirm", { code: deleteTarget.contractCode })
            : ""
        }
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          try {
            await contractsDeleteContract(target.id);
            toast.success(t("contracts.toastDeleted"));
            await load();
          } catch (err) {
            toast.error((err as Error).message);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <Card className="mt-4">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            {t("contracts.listTitle", { total: total || "…" })}
          </CardTitle>
          {loading && (
            <span className="text-xs text-slate-400">{t("common.loading")}</span>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2 text-left">{t("contracts.col.code")}</th>
                <th className="px-4 py-2 text-left">{t("contracts.col.projectName")}</th>
                <th className="px-4 py-2 text-left">{t("contracts.col.clientUnit")}</th>
                <th className="px-4 py-2 text-left">{t("contracts.col.witness")}</th>
                <th className="px-4 py-2 text-left">{t("common.status")}</th>
                <th className="px-4 py-2 text-left">{t("contracts.col.signedDate")}</th>
                <th className="px-4 py-2 text-right">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    {t("contracts.noData")}
                  </td>
                </tr>
              )}
              {items.map((c) => (
                <tr
                  key={c.id}
                  data-fn="M02.F01.I01"
                  className="border-t hover:bg-slate-50"
                >
                  <td className="px-4 py-2 font-mono text-xs">{c.contractCode}</td>
                  {/* refdata-i18n 孪生消费点：三列经 pickI18n 按 locale 取值 */}
                  <td className="px-4 py-2">
                    {pickI18n(c.projectName, c.projectNameI18n, locale)}
                  </td>
                  <td className="px-4 py-2">
                    {pickI18n(c.clientUnit, c.clientUnitI18n, locale)}
                  </td>
                  <td className="px-4 py-2">
                    {pickI18n(c.witness, c.witnessI18n, locale)}
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-500">
                    {c.entrustedDate ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMode({ kind: "edit", id: c.id });
                      }}
                    >
                      {t("common.edit")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="ml-2 text-red-600 hover:text-red-700"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(c);
                      }}
                      data-fn="M02.F01.I03"
                    >
                      {t("common.delete")}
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

// 首次挂载触发 load 的 LoadTrigger 已上移为主组件顶层 useEffect（B6 加载态门控）。
function ContractsHeader({ onNew }: { onNew: () => void }) {
  const { t } = useI18n();
  return (
    <div className="mb-4 flex items-center justify-between">
      <div>
        <h1 className="text-2xl font-semibold">{t("contracts.title")}</h1>
        <p className="text-sm text-slate-500">{t("contracts.subtitle")}</p>
      </div>
      {/* @entry M02.F01.I02 新建合同按钮 */}
      <Button onClick={onNew} data-fn="M02.F01.I02">
        {t("contracts.new")}
      </Button>
    </div>
  );
}

function ContractsFilters({
  status,
  keyword,
  onStatusChange,
  onKeywordChange,
  onSearch,
}: {
  status: string;
  keyword: string;
  onStatusChange: (v: string) => void;
  onKeywordChange: (v: string) => void;
  onSearch: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="mb-4 flex gap-2">
      <select
        className="border rounded h-9 px-2 text-sm bg-white"
        value={status}
        onChange={(e) => onStatusChange(e.target.value)}
      >
        <option value="">{t("contracts.filters.allStatuses")}</option>
        <option value="active">{t("contracts.filters.active")}</option>
        <option value="archived">{t("contracts.filters.archived")}</option>
      </select>
      <Input
        className="max-w-sm"
        placeholder={t("contracts.filters.searchPlaceholder")}
        value={keyword}
        onChange={(e) => onKeywordChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSearch();
        }}
      />
      <Button variant="outline" onClick={onSearch}>
        {t("common.search")}
      </Button>
    </div>
  );
}

function StatusBadge({ status }: { status: ContractStatus }) {
  const { t } = useI18n();
  if (status === "active") {
    return (
      <span className="inline-block rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">
        {t("contracts.status.active")}
      </span>
    );
  }
  return (
    <span className="inline-block rounded bg-slate-200 px-2 py-0.5 text-xs text-slate-600">
      {t("contracts.status.archived")}
    </span>
  );
}

function ContractFormBody({
  initial,
  onSubmit,
}: {
  initial?: Contract;
  onSubmit: (body: ContractBody) => Promise<void> | void;
}) {
  const { t } = useI18n();
  const [body, setBody] = useState<ContractBody>(
    initial
      ? {
          contractCode: initial.contractCode,
          clientUnit: initial.clientUnit,
          projectName: initial.projectName,
          projectLocation: initial.projectLocation,
          constructionUnit: initial.constructionUnit,
          inspectionSpecialtyCode: initial.inspectionSpecialtyCode,
          buildingUnit: initial.buildingUnit,
          supervisorUnit: initial.supervisorUnit,
          inspectionPerson: initial.inspectionPerson,
          inspectionPhone: initial.inspectionPhone,
          witnessUnit: initial.witnessUnit,
          witness: initial.witness,
          witnessPhone: initial.witnessPhone,
          contactPerson: initial.contactPerson,
          contactPhone: initial.contactPhone,
          entrustedDate: initial.entrustedDate,
          status: initial.status,
        }
      : EMPTY_BODY,
  );

  function patch<K extends keyof ContractBody>(key: K, value: ContractBody[K]) {
    setBody((b) => ({ ...b, [key]: value }));
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto">
        <Field
          label={t("contracts.field.code")}
          value={body.contractCode}
          onChange={(v) => patch("contractCode", v)}
        />
        <Field
          label={t("contracts.field.clientUnit")}
          value={body.clientUnit}
          onChange={(v) => patch("clientUnit", v)}
        />
        <Field
          label={t("contracts.field.projectName")}
          value={body.projectName}
          onChange={(v) => patch("projectName", v)}
        />
        <Field
          label={t("contracts.field.projectLocation")}
          value={body.projectLocation ?? ""}
          onChange={(v) => patch("projectLocation", v)}
        />
        <Field
          label={t("contracts.field.constructionUnit")}
          value={body.constructionUnit}
          onChange={(v) => patch("constructionUnit", v)}
        />
        <Field
          label={t("contracts.field.specialty")}
          value={body.inspectionSpecialtyCode ?? ""}
          onChange={(v) => patch("inspectionSpecialtyCode", v)}
        />
        <Field
          label={t("contracts.field.buildingUnit")}
          value={body.buildingUnit ?? ""}
          onChange={(v) => patch("buildingUnit", v)}
        />
        <Field
          label={t("contracts.field.supervisorUnit")}
          value={body.supervisorUnit ?? ""}
          onChange={(v) => patch("supervisorUnit", v)}
        />
        <Field
          label={t("contracts.field.inspectionPerson")}
          value={body.inspectionPerson ?? ""}
          onChange={(v) => patch("inspectionPerson", v)}
        />
        <Field
          label={t("contracts.field.inspectionPhone")}
          value={body.inspectionPhone ?? ""}
          onChange={(v) => patch("inspectionPhone", v)}
        />
        <Field
          label={t("contracts.field.witnessUnit")}
          value={body.witnessUnit}
          onChange={(v) => patch("witnessUnit", v)}
        />
        <Field
          label={t("contracts.field.witness")}
          value={body.witness}
          onChange={(v) => patch("witness", v)}
        />
        <Field
          label={t("contracts.field.witnessPhone")}
          value={body.witnessPhone ?? ""}
          onChange={(v) => patch("witnessPhone", v)}
        />
        <Field
          label={t("contracts.field.contactPerson")}
          value={body.contactPerson ?? ""}
          onChange={(v) => patch("contactPerson", v)}
        />
        <Field
          label={t("contracts.field.contactPhone")}
          value={body.contactPhone ?? ""}
          onChange={(v) => patch("contactPhone", v)}
        />
        <Field
          // 2026-12-12 用户裁定（nextjs/vue 同款）：签订日期紧跟合同编号；字段线名 entrustedDate 不变
          label={t("contracts.field.entrustedDate")}
          value={body.entrustedDate ?? ""}
          onChange={(v) => patch("entrustedDate", v)}
        />
        <div>
          <Label>{t("common.status")}</Label>
          <select
            className="border rounded h-9 px-2 text-sm bg-white w-full"
            value={body.status}
            onChange={(e) => patch("status", e.target.value as ContractStatus)}
          >
            <option value="active">{t("contracts.status.active")}</option>
            <option value="archived">{t("contracts.status.archived")}</option>
          </select>
        </div>
      </div>
      <DialogFooter>
        {/* @entry M02.F01.I02 表单内保存（新建/编辑共用同一按钮） */}
        <Button type="button" onClick={() => void onSubmit(body)} data-fn="M02.F01.I02">
          {initial ? t("common.save") : t("common.create")}
        </Button>
      </DialogFooter>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
