// M03.F01 接样管理——流程线第一环节（flowStatus='receiving'）。
// 2026-12-05 同形换接线批：镜像 nextjs ReceiptList.tsx 逐字（FlowStagePage 接线），
// react 适配点仅三条：axios .data unwrap / 无 contractStore 本地拉合同 / 路由壳在外层。
//
// 锚位（2026-12-05 人裁批 REQ-2026-043 重排后，镜像 nextjs 逐字）：
//   - 新建按钮挂 M03.F01.I03（树语义=创建接样单·接口）
//   - 编辑按钮挂 M03.F01.I04（树语义=更新接样单·接口）
//   - 删除按钮挂 M03.F01.I05（树语义=删除接样单·接口）
//   - 过滤器 filterDataFn=M03.F01.I11（接样三态过滤器，镜像 F02.I04/F03.I15；
//     原 I06 流程历史假锚退役）
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ReceiptFormModal, type ReceiptFormValues } from "./ReceiptFormModal";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FlowStagePage } from "@/features/flow-pipeline/FlowStagePage";
import type { SampleReceipt } from "@/api/endpoints/model";
import type { Contract } from "@/api/endpoints/model/contract";
import { contractsListContracts } from "@/api/endpoints/contracts/contracts";
import {
  receiptsCreateReceipt,
  receiptsDeleteReceipt,
  receiptsUpdateReceipt,
} from "@/api/endpoints/receipts/receipts";
import { useI18n } from "@/i18n/use-i18n";

/** axios 错误取人话（toast 文案面）：Error 优先，其余 String 化兜底。 */
function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}

/** 接样管理——流程线第一环节（flowStatus='receiving'）。
 * 显示接样中的接样单，可新建/编辑/删除；提交后进入任务安排。已提交的单不可编辑/删除。 */
function ReceiptRowActions({
  receipt,
  onEdit,
  onDelete,
}: {
  receipt: SampleReceipt;
  onEdit: (r: SampleReceipt) => void;
  onDelete: (r: SampleReceipt) => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <button
        onClick={() => onEdit(receipt)}
        data-fn="M03.F01.I04"
        className="px-2 py-1 text-blue-600 hover:underline"
      >
        {t("common.edit")}
      </button>
      <button
        onClick={() => onDelete(receipt)}
        data-fn="M03.F01.I05"
        className="px-2 py-1 text-red-600 hover:underline"
      >
        {t("common.delete")}
      </button>
    </>
  );
}

export function ReceiptsList() {
  const { t } = useI18n();
  // react 适配点：nextjs 走 useContractStore()，本仓无 zustand store——
  // 本地拉取，保持 list/loading/fetchContracts 同名语义。
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [contractsLoading, setContractsLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editing, setEditing] = useState<SampleReceipt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SampleReceipt | null>(null);
  const [deleting, setDeleting] = useState(false);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);

  const fetchContracts = useCallback(async () => {
    setContractsLoading(true);
    try {
      const res = await contractsListContracts({ page: 1, pageSize: 100 });
      setContracts(res.data.items);
    } catch (e) {
      // 2026-12-05 人裁 UX 缺口修复：合同拉取失败须有反馈（基线无 catch 静默）；
      // 失败不置错误态，下拉留空可经新建弹窗重开重拉。
      toast.error(t("receipts.contractsLoadFailed", { message: errMsg(e) }));
    } finally {
      setContractsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (contracts.length === 0) {
      void fetchContracts();
    }
  }, [contracts.length, fetchContracts]);

  const handleSubmit = async (values: ReceiptFormValues) => {
    setSubmitting(true);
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
      if (formMode === "create") {
        // react 适配点：axios 生成函数返回 AxiosResponse，消费侧 unwrap .data
        const created = await receiptsCreateReceipt(payload);
        setFormMode("edit");
        setEditing(created.data);
      } else if (editing) {
        await receiptsUpdateReceipt(editing.id, payload);
        setFormOpen(false);
      }
      await refreshRef.current?.();
    } catch (e) {
      // 2026-12-05 人裁 UX 缺口修复：保存失败须有反馈（基线 try/finally 无
      // catch → 静默）；弹窗不关留原态，用户可改后重试。
      toast.error(t("receipts.saveFailed", { message: errMsg(e) }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await receiptsDeleteReceipt(deleteTarget.id);
      setDeleteTarget(null);
      await refreshRef.current?.();
    } catch (e) {
      // 同上：删除失败 toast 反馈，确认弹窗留原态可重试。
      toast.error(t("receipts.deleteFailed", { message: errMsg(e) }));
    } finally {
      setDeleting(false);
    }
  };

  const toolbarAction = useCallback(
    (refresh: () => Promise<void>) => {
      refreshRef.current = refresh;
      return (
        <button
          onClick={() => {
            setFormMode("create");
            setEditing(null);
            setFormOpen(true);
          }}
          data-fn="M03.F01.I03"
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 text-sm"
        >
          {t("receipts.new")}
        </button>
      );
    },
    [t],
  );

  const rowActions = useCallback(
    (r: SampleReceipt) => {
      if (r.flowStatus === "receiving") {
        return (
          <ReceiptRowActions
            receipt={r}
            onEdit={(r) => {
              setFormMode("edit");
              setEditing(r);
              setFormOpen(true);
            }}
            onDelete={setDeleteTarget}
          />
        );
      }
      return <span className="text-gray-400 text-xs">{t("receipts.submitted")}</span>;
    },
    [t],
  );

  return (
    // @entry M03.F01.I01
    // @entry M03.F01.I11
    <>
      <FlowStagePage
        title={t("receipts.title")}
        stage="receiving"
        submitLabel={t("common.submit")}
        dataFn="M03.F01.I01"
        filterDataFn="M03.F01.I11"
        toolbar={toolbarAction}
        rowActions={rowActions}
      />

      <ReceiptFormModal
        open={formOpen}
        mode={formMode}
        initialValues={editing ?? undefined}
        contracts={contracts}
        contractsLoading={contractsLoading}
        onSubmit={handleSubmit}
        onCancel={() => setFormOpen(false)}
        loading={submitting}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        title={t("receipts.deleteTitle")}
        message={t("receipts.deleteConfirm", {
          code: deleteTarget?.commissionCode ?? "",
        })}
        confirmText={t("common.confirm")}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

export default ReceiptsList;
