// M03.F09 接样单详情 — 流程线任一环节可查看的详情页（路由 /receipts/:id）。
//
// UI 模式（对齐 REF nextjs ReceiptDetailPage）：
//   - 接样信息表（委托书 / 工程 / 取样 / 检测类别 / 流程状态 / 报告参数等）
//   - 流程历史时间线（M03.F09.I02，列出 flowHistory 全部条目）
//   - 「报告预览」按钮（M03.F09.I03）→ 弹窗（占位 Batch 2B-2 data-entry 镜像完整 ReportPreviewModal）
//   - 「关闭」按钮 → history.back()
//
// react 仓镜像要点：
//   - 用 react-router-dom 的 useParams 取 id（nextjs 是 next/navigation）
//   - 详情字段优先从 /api/receipts/:id 单条取（seed 给 id 字段）
//   - 时间线按 FLOW_STAGE_LABELS 标签 + at 时间倒序展示

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { receiptsGetReceipt } from "@/api/endpoints/receipts/receipts";
import { samplesListSamples } from "@/api/endpoints/samples/samples";
import { testRecordsListTestRecords } from "@/api/endpoints/test-records/test-records";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";
import { flowStageLabel } from "@/lib/flow-labels";
import { pickI18n } from "@/i18n/pick-i18n";
import { useI18n } from "@/i18n/use-i18n";
import { ReportPreviewModal } from "@/features/data-entry/ReportPreviewModal";
import { CalcReproductionCard } from "@/features/calc/CalcReproductionCard";
import { InlineLoading } from "@/components/app/inline-loading";
import { PageLoading } from "@/components/app/page-loading";

/** 检测数据记录行（复现卡挂载面）：记录 id + 参数码 + 只读复现卡（M06.F10.I02）。 */
interface RecordRow {
  id: string;
  parameterCode: string;
}

export function ReceiptDetail() {
  const { t, locale } = useI18n();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [receipt, setReceipt] = useState<SampleReceipt | null>(null);
  // B6 加载态：首屏即视为加载中（详情未到前不渲染 null/壳）
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  // 检测数据区（M06.F10.I02 复现卡挂载）：samples(testRecords)→逐样品取记录行。
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      // B6 修复 R1：loading 初值 true，id 缺失早退也必须落定，否则整页永久 PageLoading
      setLoading(false);
      setRecordsLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setRecordsLoading(true);
    setRecords([]);
    (async () => {
      try {
        const res = await receiptsGetReceipt(id);
        setReceipt(res.data ?? null);
      } catch (e) {
        setError(e instanceof Error ? e.message : t("receiptDetail.loadFailed"));
      } finally {
        setLoading(false);
      }
      // 检测记录链：接样单 → 样品 → 检测记录（契约 test-records 参数集只有
      // sampleId，按样品逐单拉取后摊平；失败不阻塞详情主面，显空态）。
      try {
        const sRes = await samplesListSamples({ receiptId: id, page: 1, pageSize: 200 });
        const perSample = await Promise.all(
          (sRes.data.items ?? []).map((s) =>
            testRecordsListTestRecords({ sampleId: s.id, page: 1, pageSize: 200 })
              .then((r) => r.data.items ?? [])
              .catch(() => []),
          ),
        );
        const rows: RecordRow[] = perSample.flat().map((rec) => ({
          id: rec.id,
          parameterCode: rec.parameterCode,
        }));
        setRecords(rows);
      } finally {
        setRecordsLoading(false);
      }
    })();
  }, [id, t]);

  if (loading) return <PageLoading />;
  if (error) return <div className="p-8 text-red-600">{error}</div>;
  if (!receipt) return null;

  const history = [...(receipt.flowHistory ?? [])].sort((a, b) =>
    b.at.localeCompare(a.at),
  );

  return (
    <div className="space-y-4">
      {/* @entry M03.F09.I01 接样单详情页 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">
            {t("receiptDetail.pageTitle", { code: receipt.commissionCode })}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreviewOpen(true)}
              data-fn="M03.F09.I03"
            >
              {t("receiptDetail.preview")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
              {t("receiptDetail.back")}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-x-4 gap-y-2 text-sm">
            <div>
              <span className="text-slate-500">{t("receiptDetail.commissionCode")}</span>
              {receipt.commissionCode}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.commissionDate")}</span>
              {receipt.commissionDate}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.projectName")}</span>
              {/* refdata-i18n 孪生消费点：详情 12 字段经 pickI18n 按 locale 取值 */}
              {pickI18n(receipt.projectName, receipt.projectNameI18n, locale) || "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.clientUnit")}</span>
              {pickI18n(receipt.clientUnit, receipt.clientUnitI18n, locale) || "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.buildingUnit")}</span>
              {pickI18n(receipt.buildingUnit, receipt.buildingUnitI18n, locale) || "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.supervisorUnit")}</span>
              {pickI18n(receipt.supervisorUnit, receipt.supervisorUnitI18n, locale) ||
                "—"}
            </div>
            <div>
              <span className="text-slate-500">
                {t("receiptDetail.constructionUnit")}
              </span>
              {pickI18n(receipt.constructionUnit, receipt.constructionUnitI18n, locale) ||
                "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.witnessUnit")}</span>
              {pickI18n(receipt.witnessUnit, receipt.witnessUnitI18n, locale) || "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.witness")}</span>
              {pickI18n(receipt.witness, receipt.witnessI18n, locale) || "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.inspector")}</span>
              {pickI18n(receipt.inspector, receipt.inspectorI18n, locale) || "—"}
            </div>
            <div>
              <span className="text-slate-500">
                {t("receiptDetail.samplingLocation")}
              </span>
              {pickI18n(receipt.samplingLocation, receipt.samplingLocationI18n, locale) ||
                "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.receivedBy")}</span>
              {pickI18n(receipt.receivedBy, receipt.receivedByI18n, locale) || "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.reportCategory")}</span>
              {receipt.categoryCode}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.testCategory")}</span>
              {pickI18n(receipt.testCategory, receipt.testCategoryI18n, locale) || "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.sampleSource")}</span>
              {pickI18n(receipt.sampleSource, receipt.sampleSourceI18n, locale) || "—"}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.contractId")}</span>
              {receipt.contractId}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.flowStatus")}</span>
              {flowStageLabel(receipt.flowStatus, t)}
            </div>
            <div>
              <span className="text-slate-500">{t("receiptDetail.result")}</span>
              {receipt.result === "pass"
                ? t("flow.result.pass")
                : receipt.result === "fail"
                  ? t("flow.result.fail")
                  : "—"}
            </div>
            {receipt.assigneeName && (
              <div>
                <span className="text-slate-500">{t("receiptDetail.assignee")}</span>
                {pickI18n(receipt.assigneeName, receipt.assigneeNameI18n, locale)}
              </div>
            )}
            {receipt.plannedTestDate && (
              <div>
                <span className="text-slate-500">
                  {t("receiptDetail.plannedTestDate")}
                </span>
                {receipt.plannedTestDate}
              </div>
            )}
            {receipt.reportCode && (
              <div>
                <span className="text-slate-500">{t("receiptDetail.reportCode")}</span>
                {receipt.reportCode}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* @entry M03.F09.I02 流程历史时间线（按 at 倒序） */}
      <Card data-fn="M03.F09.I02">
        <CardHeader>
          <CardTitle className="text-base">{t("receiptDetail.flowHistory")}</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <div className="py-4 text-center text-sm text-slate-400">
              {t("receiptDetail.flowHistoryEmpty")}
            </div>
          ) : (
            <ol className="space-y-2">
              {history.map((h, i) => {
                const actionLabel =
                  h.action === "submit"
                    ? t("flow.action.submit")
                    : h.action === "return"
                      ? t("flow.action.return")
                      : t("flow.action.withdraw");
                return (
                  <li
                    key={i}
                    className="flex items-center gap-3 border-l-2 border-slate-200 pl-3"
                  >
                    <span className="text-xs text-slate-400">{h.at}</span>
                    <span className="font-medium">{actionLabel}</span>
                    <span className="text-sm text-slate-600">
                      {flowStageLabel(h.from, t)} → {flowStageLabel(h.to, t)}
                    </span>
                    <span className="text-xs text-slate-500">
                      {t("receiptDetail.operator")}
                      {h.operator}
                    </span>
                    {h.reason && (
                      <span className="text-xs text-slate-500">
                        {t("receiptDetail.reason")}
                        {h.reason}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>

      {/* 检测数据记录行 × 记录复现卡（R3 spec 2026-11-23 G3，M06.F10.I02）——
          对齐 nextjs ReceiptDetail「记录行挂复现卡」语义；react 详情页原无记录
          列表（只有接样信息+流程历史），此处补最小记录行区块作为挂载面。 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("receiptDetail.testData")}</CardTitle>
        </CardHeader>
        <CardContent>
          {recordsLoading ? (
            <div className="py-4 text-center">
              <InlineLoading />
            </div>
          ) : records.length === 0 ? (
            <div className="py-4 text-center text-sm text-slate-400">
              {t("receiptDetail.noTestRecords")}
            </div>
          ) : (
            <div className="space-y-3">
              {records.map((rec) => (
                <div key={rec.id} className="border-t pt-2 first:border-t-0 first:pt-0">
                  <div className="text-sm">
                    <span className="font-mono text-xs">{rec.id}</span>
                    <span className="ml-3 text-slate-500">
                      {t("receiptDetail.param")}
                      {rec.parameterCode}
                    </span>
                  </div>
                  <CalcReproductionCard recordId={rec.id} />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ReportPreviewModal
        open={previewOpen}
        receipt={receipt}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
