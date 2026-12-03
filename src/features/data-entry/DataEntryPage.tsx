// M03.F03 数据录入 — 流程线第三环节（flowStatus='data_entry'）。
//
// 镜像 nextjs REF src/features/data-entry/DataEntryPage.tsx（react 简化壳版）：
//   - 顶部筛选 + 列表（按 flowStatus='data_entry' 过滤接样单）
//   - 每行「录入结果」按钮（M03.F03.I03）→ 打开 EntryModal
//   - EntryModal：样品/参数下拉选卡形态（壳保留），卡片内核 = DynamicFormRenderer
//     （schema 驱动，ADR-0056）：config 自 resolveInterfaceByParam；formulaInput 自
//     calculation-methods calc 行（formula → 跨参数求值入参 / manual → 直录信号 /
//     比值 → crossRecord 联立）；evaluateTarget 自 technical-requirements +
//     接样单判定/检测依据 + 样品属性上下文。求值链 POST /api/calc/evaluate →
//     rules（useCalcEvaluate）；formulaInput 缺位（无 calc 行）时 renderer 本地
//     回退（nextjs 同构降级面，plan 已批保留）。
//   - 「保存检测记录」按钮（M03.F03.I02）→ POST/PUT /api/test-records（带 ext）
//
// 前端功能面对齐批（2026-12-03/04）：registry + 11 手写卡退役（与 nextjs ADR-0056
// 收口对齐），唯一渲染路径 DynamicFormRenderer。

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { receiptsListReceipts } from "@/api/endpoints/receipts/receipts";
import { samplesListSamples } from "@/api/endpoints/samples/samples";
import {
  inspectionDictionaryListParameters,
  inspectionDictionaryListStandardParameterLinks,
  inspectionDictionaryListStandards,
} from "@/api/endpoints/inspection-dictionary/inspection-dictionary";
import {
  paramInterfacesListParamInterfaceLinks,
  paramInterfacesListParamInterfaces,
} from "@/api/endpoints/param-interfaces/param-interfaces";
import { calculationMethodsListCalculationMethods } from "@/api/endpoints/calculation-methods/calculation-methods";
import { technicalRequirementsListTechnicalRequirements } from "@/api/endpoints/technical-requirements/technical-requirements";
import {
  testRecordsCreateTestRecord,
  testRecordsListTestRecords,
  testRecordsUpdateTestRecord,
} from "@/api/endpoints/test-records/test-records";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";
import type { Sample } from "@/api/endpoints/model/sample";
import type { InspectionParameter } from "@/api/endpoints/model/inspectionParameter";
import type { TestRecord } from "@/api/endpoints/model/testRecord";
import type { InspectionStandard } from "@/api/endpoints/model/inspectionStandard";
import type { StandardParameterLink } from "@/api/endpoints/model/standardParameterLink";
import type { CalculationMethod } from "@/api/endpoints/model/calculationMethod";
import type { ParamInterface, ParamInterfaceLink } from "@/api/endpoints/model";
import { FLOW_STAGE_LABELS } from "@/lib/flow-labels";
import { DynamicFormRenderer } from "./DynamicFormRenderer";
import { resolveInterfaceByParam } from "./models/resolveInterfaceByParam";
import { buildFormulaCrossValues, type CardConfig } from "./models/formula-sources";
import { strengthsFromRecordResult } from "./models/algorithms";
import type {
  CrossRecordInput,
  FormulaInput,
  TechnicalRequirementRow,
} from "./models/types";
import { PageLoading } from "@/components/app/page-loading";

export function DataEntryPage() {
  const [items, setItems] = useState<SampleReceipt[]>([]);
  const [total, setTotal] = useState(0);
  const [keyword, setKeyword] = useState("");
  // B6 加载态：首屏即视为加载中（首帧不渲染空表壳；refetch 走 per-widget 加载中）
  const [loading, setLoading] = useState(true);
  const [entryTarget, setEntryTarget] = useState<SampleReceipt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const mounted = useRef(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await receiptsListReceipts({
        page: 1,
        pageSize: 50,
        flowStatus: "data_entry",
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

  // B6 加载态：首次数据到达前整页 PageLoading，不渲染空表壳
  if (loading && items.length === 0) return <PageLoading />;

  return (
    <>
      {/* @entry M03.F03.I01 数据录入页 */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">数据录入</h1>
          <p className="text-sm text-slate-500">
            M03.F03 样品检测数据录入与人工改判（flowStatus=data_entry）
          </p>
        </div>
      </div>

      <div className="mb-4 flex gap-2">
        <Input
          className="max-w-sm"
          placeholder="按委托书编号搜索"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void load();
          }}
        />
        <Button variant="outline" onClick={() => void load()}>
          搜索
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">待录入接样单（{total || "…"}）</CardTitle>
          {loading && <span className="text-xs text-slate-400">加载中…</span>}
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2 text-left">委托书编号</th>
                <th className="px-4 py-2 text-left">工程名称</th>
                <th className="px-4 py-2 text-left">检测人员</th>
                <th className="px-4 py-2 text-left">计划日期</th>
                <th className="px-4 py-2 text-left">流程状态</th>
                <th className="px-4 py-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    （无待录入接样单）
                  </td>
                </tr>
              )}
              {items.map((r) => (
                <tr key={r.id} className="border-t hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono text-xs">
                    <Link
                      to={`/receipts/${r.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {r.commissionCode}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{r.projectName ?? "—"}</td>
                  <td className="px-4 py-2">{r.assigneeName ?? "—"}</td>
                  <td className="px-4 py-2">{r.plannedTestDate ?? "—"}</td>
                  <td className="px-4 py-2 text-xs">
                    {FLOW_STAGE_LABELS[r.flowStatus] ?? r.flowStatus}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEntryTarget(r)}
                      data-fn="M03.F03.I03"
                    >
                      录入结果
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <EntryModal
        receipt={entryTarget}
        open={entryTarget !== null}
        onClose={() => setEntryTarget(null)}
        submitting={submitting}
        setSubmitting={setSubmitting}
        onSaved={() => {
          setEntryTarget(null);
          void load();
        }}
      />
    </>
  );
}

function EntryModal({
  receipt,
  open,
  onClose,
  submitting,
  setSubmitting,
  onSaved,
}: {
  receipt: SampleReceipt | null;
  open: boolean;
  onClose: () => void;
  submitting: boolean;
  setSubmitting: (v: boolean) => void;
  onSaved: () => void;
}) {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [parameters, setParameters] = useState<InspectionParameter[]>([]);
  const [records, setRecords] = useState<Record<string, TestRecord>>({});
  const [standards, setStandards] = useState<InspectionStandard[]>([]);
  const [stdParams, setStdParams] = useState<StandardParameterLink[]>([]);
  const [techReqs, setTechReqs] = useState<TechnicalRequirementRow[]>([]);
  const [calcMethods, setCalcMethods] = useState<CalculationMethod[]>([]);
  const [interfaces, setInterfaces] = useState<ParamInterface[]>([]);
  const [links, setLinks] = useState<ParamInterfaceLink[]>([]);
  const [selectedSampleId, setSelectedSampleId] = useState<string>("");
  const [activeParamCode, setActiveParamCode] = useState<string>("");
  // 脏键：弹窗内用户已输入但尚未保存的 `${sampleId}#${paramCode}`。
  // refetch 与用户输入存在竞态（输入框先于 refetch 落定渲染）——refetch 回填
  // 若无条件覆盖 records，会把用户刚敲的字静默冲回旧值（e2e AC-4 实证：
  // PUT 已发、GET 旧值后到反杀客户端态）。脏键 refetch 不覆盖（vue 仓同修）。
  const dirtyKeys = useRef(new Set<string>());

  useEffect(() => {
    if (!open || !receipt) return;
    dirtyKeys.current.clear();
    (async () => {
      try {
        // 样品 + 参数并发；检测记录契约只支持 sampleId 过滤（无 receiptId 参数），
        // 样品到齐后按 sampleId 归集。求值链十端点同批拉齐（镜像 nextjs load 九路
        // Promise.all 形状）：依据字典/挂链/技术要求/界面字典/界面挂链/计算方法。
        const [
          sItems,
          pItems,
          stdItems,
          stdParamItems,
          reqList,
          piRes,
          piLinkRes,
          calcRes,
        ] = await Promise.all([
          samplesListSamples({ receiptId: receipt.id, page: 1, pageSize: 50 })
            .then((r) => (r.data?.items ?? []) as Sample[])
            .catch(() => [] as Sample[]),
          inspectionDictionaryListParameters({ page: 1, pageSize: 200 })
            .then((r) => (r.data?.items ?? []) as InspectionParameter[])
            .catch(() => [] as InspectionParameter[]),
          inspectionDictionaryListStandards({ page: 1, pageSize: 500 })
            .then((r) => (r.data?.items ?? []) as InspectionStandard[])
            .catch(() => [] as InspectionStandard[]),
          inspectionDictionaryListStandardParameterLinks()
            .then((r) => (r.data?.items ?? []) as StandardParameterLink[])
            .catch(() => [] as StandardParameterLink[]),
          technicalRequirementsListTechnicalRequirements()
            .then((r) => (r.data ?? []) as TechnicalRequirementRow[])
            .catch(() => [] as TechnicalRequirementRow[]),
          paramInterfacesListParamInterfaces({ page: 1, pageSize: 500 })
            .then((r) => (r.data?.items ?? []) as ParamInterface[])
            .catch(() => [] as ParamInterface[]),
          paramInterfacesListParamInterfaceLinks()
            .then((r) => (r.data?.items ?? []) as ParamInterfaceLink[])
            .catch(() => [] as ParamInterfaceLink[]),
          calculationMethodsListCalculationMethods()
            .then((r) => (r.data ?? []) as CalculationMethod[])
            .catch(() => [] as CalculationMethod[]),
        ]);
        const recordPages = await Promise.all(
          sItems.map((s) =>
            testRecordsListTestRecords({ sampleId: s.id, page: 1, pageSize: 200 }).catch(
              () => null,
            ),
          ),
        );
        const tItems = recordPages.flatMap((p) => p?.data?.items ?? []);
        setSamples(sItems);
        setParameters(pItems);
        setStandards(stdItems);
        setStdParams(stdParamItems);
        setTechReqs(reqList);
        setInterfaces(piRes);
        setLinks(piLinkRes);
        setCalcMethods(calcRes);
        const map: Record<string, TestRecord> = {};
        for (const t of tItems) {
          const key = `${t.sampleId}#${t.parameterCode}`;
          // refetch 期间用户已输入的脏键不覆盖（见 dirtyKeys 注释）
          if (!dirtyKeys.current.has(key)) map[key] = t;
        }
        // setRecords 是整体替换：被守卫跳过的脏键若不从旧 state 合并回来，
        // 用户在途编辑会被整个冲掉（records[key] 变 undefined，save 读空走
        // POST 建全空记录——e2e react AC-4 实证）。vue 仓逐键赋值无此问题。
        setRecords((prev) => {
          const merged = { ...map };
          for (const key of dirtyKeys.current) {
            if (prev[key]) merged[key] = prev[key];
          }
          return merged;
        });
        if (sItems.length > 0) setSelectedSampleId(sItems[0]!.id);
        if (pItems.length > 0) setActiveParamCode(pItems[0]!.code);
      } catch (e) {
        toast.error((e as Error).message);
      }
    })();
  }, [open, receipt]);

  // 参数 → 界面 schema 派发表（ADR-0056）：未绑定参数由 DynamicFormRenderer 走
  // 通用采集卡回退。retest_mode=double 时解析器对命中 config 深拷贝翻倍。
  const interfaceByParam = useMemo(
    () =>
      resolveInterfaceByParam(
        interfaces,
        links,
        receipt?.categoryCode,
        undefined,
        receipt?.retestMode,
      ),
    [interfaces, links, receipt?.categoryCode, receipt?.retestMode],
  );

  if (!receipt) return null;

  const selectedSample = samples.find((s) => s.id === selectedSampleId) ?? null;

  // 当前样品的检测记录：parameterCode -> record（records 联合键含 dirty 合并值）
  const recordByParam = new Map<string, TestRecord>();
  for (const r of Object.values(records)) {
    if (r.sampleId === selectedSampleId) recordByParam.set(r.parameterCode, r);
  }

  // 检测依据候选的查表索引
  const standardByCode = new Map(standards.map((s) => [s.code, s]));

  // 强屈比(IP-0559)/超强比(IP-0560) 跨记录联立：同样品 IP-0087 抗拉 + IP-0086 屈服 +
  // 标准屈服值。ADR-0056：优先读 rec.ext.strengths（新记录），旧记录回退 result JSON
  // 反解析（strengthsFromRecordResult 随 algorithms.ts 收编，rebar-mechanics.ts 退役）。
  const strengthsOf = (r: TestRecord | undefined): number[] => {
    const fromData = r?.ext?.["strengths"];
    if (Array.isArray(fromData)) {
      return fromData.filter(
        (v): v is number => typeof v === "number" && Number.isFinite(v),
      );
    }
    return strengthsFromRecordResult(r?.result);
  };
  const crossRecord: CrossRecordInput = {
    tensileStrengths: strengthsOf(recordByParam.get("IP-0087")),
    yieldStrengths: strengthsOf(recordByParam.get("IP-0086")),
    specStandardYield: techReqs.find(
      (r) =>
        r.inspectionParameterCode === "IP-0086" &&
        r.verificationStatus === "verified" &&
        r.minValue != null,
    )?.minValue,
  };
  const RATIO_PARAMS = new Set(["IP-0559", "IP-0560"]);

  // formula 合成卡跨参数求值入参：formula 串 SSOT=calc 行；被引用参数的实测值取
  // 「当前 dirty 输入 > 已存记录 result」（dirty 输入已合并在 records 联合键里）；
  // 缺失=undefined 禁兜 0。manual calc 行（formula 空）→ 空公式 FormulaInput 作
  // 直录信号（renderer 据此进直录分支：单输入列值发 evaluate，徽章映射响应
  // verdict）。无 calc 行参数 → undefined（renderer 本地回退，数据面降级可见）。
  const calcByParam = new Map(
    calcMethods
      .filter((m) => m.algorithmType === "formula" && m.formula)
      .map((m) => [m.inspectionParameterCode, m]),
  );
  const paramResultValue = (code: string): number | undefined => {
    const raw = (recordByParam.get(code)?.result ?? "").toString().trim();
    if (raw === "") return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };
  const formulaInputFor = (code: string): FormulaInput | undefined => {
    const row = calcByParam.get(code);
    if (row?.formula) {
      // 双源合并：卡输入列吃 ext 平袋（renderer onChange 回传合并进 records[key].ext
      // ）→ 跨参数记录兜底；IP 形吃跨参数记录。都缺 → undefined 禁兜 0。
      const crossValues = buildFormulaCrossValues({
        formula: row.formula,
        cardConfig: interfaceByParam[code]?.config as CardConfig | undefined,
        extBag: (recordByParam.get(code)?.ext ?? null) as Record<string, unknown> | null,
        paramResultValue,
      });
      return { formula: row.formula, crossValues };
    }
    // R3（2026-11-23 人裁「都转给 rules」）：强屈比/超强比也走 I01——formulaInput
    // 只驮种子公式串，crossRecord 数组逐组展开由 renderer/组装器承担。
    if (RATIO_PARAMS.has(code)) {
      const ratioRow = calcMethods.find(
        (m) => m.inspectionParameterCode === code && m.formula,
      );
      if (ratioRow?.formula) return { formula: ratioRow.formula, crossValues: {} };
    }
    // manual 直录卡（2026-11-25 人裁 A 批）：manual calc 行（formula 空）→ 空公式
    // 直录信号。无 calc 行参数仍 undefined（无行不判定）。
    const manualRow = calcMethods.find(
      (m) => m.inspectionParameterCode === code && !m.formula,
    );
    if (manualRow) return { formula: "", crossValues: {} };
    return undefined;
  };

  const activeParam = parameters.find((p) => p.code === activeParamCode);
  const rec =
    selectedSampleId && activeParamCode
      ? records[`${selectedSampleId}#${activeParamCode}`]
      : undefined;

  // evaluate 查找式目标装配（镜像 nextjs parameters.map 体内同款口径）：
  // 判定依据 = 接样单 judgment_basis ∩ 参数挂链标准集，退数组首元素，再退记录
  // standardCode（旧记录），再退唯一挂链依据；检测依据 = testing_basis ∩ 本参数
  // 计算方法行标准集（发一个无 calc 行的标准码会吃 404），无交集键省略——服务端
  // 按参数兜底选行。技术要求候选按 标准/牌号/等级/规格/型号 过滤（2026-11-25
  // 人裁双标准解耦：判定全服务端，页面只装配上下文）。
  const paramStdCodes = new Set(
    stdParams
      .filter((sp) => sp.inspectionParameterCode === activeParamCode)
      .map((sp) => sp.inspectionStandardCode),
  );
  const judgmentBasisArr = Array.isArray(receipt.judgmentBasis)
    ? receipt.judgmentBasis
    : [];
  const judgmentStd =
    judgmentBasisArr.find((c) => paramStdCodes.has(c)) ??
    judgmentBasisArr.find((c) => c !== "") ??
    rec?.standardCode ??
    (paramStdCodes.size === 1 ? [...paramStdCodes][0]! : "");
  const basisOptions = stdParams
    .filter((sp) => sp.inspectionParameterCode === activeParamCode)
    .map((sp) => standardByCode.get(sp.inspectionStandardCode))
    .filter((s): s is InspectionStandard => !!s);
  const calcStdCodes = new Set(
    calcMethods
      .filter((cm) => cm.inspectionParameterCode === activeParamCode)
      .map((cm) => cm.testingStandardCode)
      .filter((c): c is string => !!c),
  );
  const testingBasisArr = Array.isArray(receipt.testingBasis) ? receipt.testingBasis : [];
  const testingStd = testingBasisArr.find((c) => calcStdCodes.has(c)) ?? "";
  const reqOptions = techReqs.filter((r) => {
    if (!activeParam || r.inspectionParameterCode !== activeParam.code) return false;
    if (judgmentStd && r.judgmentStandardCode !== judgmentStd) return false;
    if (r.brand && r.brand !== selectedSample?.brand) return false;
    if (r.grade && r.grade !== selectedSample?.grade) return false;
    if (r.spec && r.spec !== selectedSample?.specification) return false;
    if (r.model && r.model !== selectedSample?.model) return false;
    return true;
  });

  async function handleSave() {
    if (!receipt || !selectedSampleId || !activeParamCode) return;
    setSubmitting(true);
    try {
      const body = {
        sampleId: selectedSampleId,
        parameterCode: activeParamCode,
        result: rec?.result ?? "",
        verdict: rec?.verdict ?? "",
        standardCode: rec?.standardCode ?? "",
        requirement: rec?.requirement ?? "",
        // 渲染器 emit 的采集原值/计算产物快照随保存落库（CreateTestRecordRequest.ext）
        ext: (rec?.ext ?? {}) as Record<string, unknown>,
      };
      if (rec?.id) {
        await testRecordsUpdateTestRecord(rec.id, body);
      } else {
        await testRecordsCreateTestRecord(body);
      }
      toast.success("检测记录已保存");
      dirtyKeys.current.clear();
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>录入结果 — {receipt.commissionCode}</DialogTitle>
          <DialogDescription>
            选择样品 + 检测参数后填写检测结果与单项评定。
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto">
          <div>
            <Label className="text-xs">样品</Label>
            <select
              aria-label="样品"
              className="border rounded h-9 px-2 text-sm w-full bg-white"
              value={selectedSampleId}
              onChange={(e) => setSelectedSampleId(e.target.value)}
            >
              {samples.length === 0 && <option value="">（无样品）</option>}
              {samples.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.sampleCode}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label className="text-xs">检测参数</Label>
            <select
              aria-label="检测参数"
              className="border rounded h-9 px-2 text-sm w-full bg-white"
              value={activeParamCode}
              onChange={(e) => setActiveParamCode(e.target.value)}
            >
              {parameters.length === 0 && <option value="">（无参数）</option>}
              {parameters.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3">
          {activeParam ? (
            <DynamicFormRenderer
              parameter={activeParam}
              record={rec}
              sampleId={selectedSampleId}
              sampleSpecification={selectedSample?.specification}
              standards={basisOptions}
              stdParams={stdParams}
              techReqs={reqOptions}
              config={interfaceByParam[activeParamCode]?.config}
              crossRecord={
                activeParamCode && RATIO_PARAMS.has(activeParamCode)
                  ? crossRecord
                  : undefined
              }
              formulaInput={
                selectedSampleId ? formulaInputFor(activeParamCode) : undefined
              }
              evaluateTarget={{
                judgmentStandardCode: judgmentStd,
                testingStandardCode: testingStd || undefined,
                sample: {
                  brand: selectedSample?.brand,
                  grade: selectedSample?.grade,
                  spec: selectedSample?.specification,
                  model: selectedSample?.model,
                },
              }}
              onChange={(patch) => {
                if (!selectedSampleId || !activeParamCode) return;
                const key = `${selectedSampleId}#${activeParamCode}`;
                dirtyKeys.current.add(key);
                setRecords((prev) => ({
                  ...prev,
                  [key]: {
                    ...(prev[key] ?? ({} as TestRecord)),
                    id: prev[key]?.id ?? "",
                    sampleId: selectedSampleId,
                    parameterCode: activeParamCode,
                    ...patch,
                  } as TestRecord,
                }));
              }}
            />
          ) : (
            <div className="border rounded p-4 text-sm text-slate-400">
              暂无可用检测参数
            </div>
          )}
        </div>

        <DialogFooter className="mt-4">
          {/* @entry M03.F03.I02 保存检测记录按钮 */}
          <Button
            onClick={() => void handleSave()}
            disabled={submitting || !selectedSampleId || !activeParamCode}
            data-fn="M03.F03.I02"
          >
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default DataEntryPage;
