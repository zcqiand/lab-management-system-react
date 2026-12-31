import { useCallback, useEffect, useRef, useState } from "react";
import {
  samplesListSamples,
  samplesUpdateSampleExt,
} from "@/api/endpoints/samples/samples";
import { testRecordsListTestRecords } from "@/api/endpoints/test-records/test-records";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";
import type { Sample } from "@/api/endpoints/model/sample";
import type { TestRecord } from "@/api/endpoints/model/testRecord";
import type { ExtFieldDefLike } from "./SampleExtFieldsModal";
import {
  assembleReport,
  extFieldsFor,
  flattenForDocx,
  initReportTemplateData,
  resolveTemplateCode,
  templatePathFor,
  type PrintTemplateManifestItem,
} from "./reportTemplateData";
import { ORG_INFO, type OrgInfo } from "./org-info";
import { useI18n } from "@/i18n/use-i18n";
import { PDF_TEMPLATES } from "@/data/templates/manifests";
import { env } from "@/lib/env";
import { TOKEN_STORAGE_KEYS } from "@/api/contracts";
import { SampleExtFieldsModal } from "./SampleExtFieldsModal";
import { DialogHeaderActions } from "@/components/app/dialog-header-actions";
import { useDialogDrag } from "@/hooks/use-dialog-drag";
import { useDialogMaximize } from "@/hooks/use-dialog-maximize";

/**
 * 按样品归集检测记录——契约 list 端点只支持 sampleId/parameterCode 过滤
 * （无 receiptId 参数），对样品集合逐个取再合并。
 */
async function recordsOfSamples(sampleIds: string[]): Promise<TestRecord[]> {
  const pages = await Promise.all(
    sampleIds.map((id) =>
      testRecordsListTestRecords({ sampleId: id, page: 1, pageSize: 200 }).catch(
        () => null,
      ),
    ),
  );
  return pages.flatMap((p) => p?.data?.items ?? []);
}

/** 报告编号(RN) → 模板登记判定（有无 templatePath）。
 *  RN 主数据（templatePath）经 initReportTemplateData（SDK 取数）装载。
 *  未 init / 无 templatePath 的类别返回 null → 组件走「暂无报告模板」分支。 */
export function pickTemplateUrl(categoryCode: string): string | null {
  const fname = templatePathFor(categoryCode);
  return fname ? `/templates/${encodeURIComponent(fname)}` : null;
}

// —— PDF 分支（print 渲染服务，唯一渲染路径）——
//
// 渲染链演化史：docx-preview 浏览器渲染（已退役，2026-12-03 镜像 nextjs「模板交给
// print」裁定）→ print 渲染服务 SPA 直连唯一路径。print 侧 CORS 白名单放行本仓
// origin（print 批 8a63d0d，LAB_CORS_ALLOWED_ORIGINS），浏览器跨域直连三步链：
//   ① GET {print}/api/print/templates 清单反查 templateCode（manifest 无登记 → 显式
//      「模板未登记」，禁按数字前缀推导兜底——ADR-0019 同款 fail-fast 口径）
//   ② GET {print}/api/print/templates/{code}/schema 取 fieldKeys → flat 投影
//      （schema 键全集覆盖，400 FIELD_SCHEMA_MISMATCH 对称差在消费侧先清零）
//   ③ POST {print}/api/print/render {templateCode, fields} → application/pdf blob
// 错误面：print 不可达/5xx/体不可解析 → 显式「打印服务不可达」；print 语义错误体
//（{code,message}，401/403/400/404）message 原样上浮弹窗。
// 与 nextjs 的差异仅在传输面：nextjs 走同源 /api/print 薄代理，本仓 SPA 直连
// （URL 前缀 env.printApiUrl），三步链与错误语义逐字对齐。

const PRINT_SERVICE_UNREACHABLE = "打印服务不可达";

/** 带登录 token 的 print 直连 fetch（Bearer 与 axios 拦截器同源：契约 key lab.accessToken）。 */
function printFetch(url: string, init?: RequestInit): Promise<Response> {
  let token: string | null = null;
  try {
    token = localStorage.getItem(TOKEN_STORAGE_KEYS.accessToken);
  } catch {
    token = null;
  }
  return fetch(`${env.printApiUrl}${url}`, {
    ...init,
    headers: {
      ...(init?.headers as Record<string, string> | undefined),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

/** print 响应非 2xx → Error：5xx 或体不可解析 = 「打印服务不可达」；
 * print 语义错误体（{code,message}）message 原样上浮。 */
async function assertPrintOk(res: Response): Promise<void> {
  if (res.ok) return;
  let body: { message?: unknown } | null = null;
  try {
    body = (await res.json()) as { message?: unknown };
  } catch {
    body = null;
  }
  if (res.status >= 500 || !body || typeof body.message !== "string") {
    throw new Error(PRINT_SERVICE_UNREACHABLE);
  }
  throw new Error(body.message);
}

/** render 载荷三步链：manifest 反查 templateCode → schema fieldKeys → flat 投影 →
 *  POST render 成品 PDF Blob。取消语义：createObjectURL 归调用方在 isCancelled
 *  复核之后做——本函数只取字节，被取消的旧 run 不得产出 blob URL（竞态防覆盖）。
 *  isCancelled 贯穿全 await 链；中途取消返回 null。 */
async function renderPdfViaPrintService(opts: {
  basename: string;
  flat: Record<string, unknown>;
  locale: string;
  isCancelled: () => boolean;
}): Promise<Blob | null> {
  const manifestRes = await printFetch("/api/print/templates");
  await assertPrintOk(manifestRes);
  const manifest = (await manifestRes.json()) as PrintTemplateManifestItem[];
  const templateCode = resolveTemplateCode(`${opts.basename}.docx`, manifest);
  if (!templateCode) throw new Error("模板未登记");
  if (opts.isCancelled()) return null;

  const schemaRes = await printFetch(
    `/api/print/templates/${encodeURIComponent(templateCode)}/schema`,
  );
  await assertPrintOk(schemaRes);
  const schema = (await schemaRes.json()) as { fieldKeys?: unknown };
  const fieldKeys = Array.isArray(schema.fieldKeys)
    ? schema.fieldKeys.filter((k): k is string => typeof k === "string")
    : [];

  // flat → fields 投影：schema 键全集覆盖（不多不少）；flat 缺键落空串
  //（flattenForDocx 的「—」兜底只在 flat 有键时生效）
  const fields: Record<string, string> = {};
  for (const key of fieldKeys) {
    const v = opts.flat[key];
    fields[key] =
      typeof v === "string" ? v : v === undefined || v === null ? "" : String(v);
  }

  const renderRes = await printFetch("/api/print/render", {
    method: "POST",
    // Accept-Language：print 侧按头选模板语种（六语化批 2026-12-31 镜像波，
    // 正典=lab-nextjs v0.4.0-20261231；仅 render 步带，templates/schema 不带）
    headers: { "Content-Type": "application/json", "Accept-Language": opts.locale },
    body: JSON.stringify({ templateCode, fields }),
  });
  await assertPrintOk(renderRes);
  if (opts.isCancelled()) return null;
  return renderRes.blob();
}

/** 模板登记面判定：RN templatePath 的 basename 在 PDF_TEMPLATES 登记（名单=
 * print 仓 TemplateRegistry 一一对应）→ 返回 basename，否则 null。
 * docx 退役后 null 不落 docx 分支，而是显式报错「模板未登记」。
 * effect 与 renderPreview 共用单一来源，避免两处各算一遍。 */
function registeredBasename(categoryCode: string): string | null {
  const fname = templatePathFor(categoryCode);
  const basename = fname ? fname.replace(/\.docx$/, "") : null;
  return basename && PDF_TEMPLATES.includes(basename) ? basename : null;
}

interface Props {
  open: boolean;
  receipt: SampleReceipt;
  onClose: () => void;
}

/** 预览渲染（模块级，组件外）：print 渲染服务唯一路径（SPA 直连）。
 *  setPdfBlobUrl / isCancelled 由调用方注入——组件作用域不留此函数。
 *  isCancelled：effect 重跑（切单据）后旧 run 的取消旗标。renderPreview
 *  内部多段 await（print 直连链）期间 effect 可能已重跑——cleanup 已 revoke 且
 *  新 run 在途，旧 run 完成后若仍 setPdfBlobUrl 会 revoke 掉新 run 的 blob 并把
 *  **错误单据**的预览静默展示。因此每个 await 之后、setPdfBlobUrl 之前都查取消；
 *  取消即静默 return（静默放弃属取消语义，非兜底）。 */
async function renderPreview({
  categoryCode,
  samples,
  records,
  org,
  locale,
  receipt: rcpt,
  setPdfBlobUrl,
  isCancelled,
}: {
  categoryCode: string;
  samples: Sample[];
  records: TestRecord[];
  org: OrgInfo | null;
  locale: string;
  receipt: SampleReceipt;
  setPdfBlobUrl: (url: string) => void;
  isCancelled: () => boolean;
}): Promise<void> {
  if (isCancelled()) return;
  // 预览合成：模板（103/104/110 等）的「样品名称」cell 来自 sample.sampleName，
  // 但用户在样品管理里实际录入的是 型号 / 等级 / 牌号（sample.model/grade/brand），
  // 这两个字段对不上 → 预览跟数据录入「压根不匹配」。
  // 这里把首样品的 sampleName 合成成 `${model} ${grade} ${brand}`，
  // 优先取 sample.ext.sampleModel/sampleGrade/sampleBrand（extFields 补录的），
  // 再回退到 sample 内建字段，最后才用 sampleName 原值。
  // 不改 DB；只改本次预览用的内存对象。
  // （型号/等级/牌号本身由 SampleManagerModal 收集在 sample.model/grade/brand；
  // 不再作为 InspectionReportName.extFields 由「检测报告名称扩展属性维护」维护——
  // 它们是样品事实，不该走报告类别配置层。）
  const displaySamples = applyComposedSampleName(samples);
  const data = assembleReport({ receipt: rcpt, samples: displaySamples, records, org });
  const basename = registeredBasename(categoryCode);
  // docx 退役（2026-12-03 镜像 nextjs「模板交给 print」裁定）：登记面外模板显式报错，
  // 禁静默降级——docx 文件已删，此路径无渲染手段（ADR-0019 同款 fail-fast 口径）。
  if (!basename) throw new Error("模板未登记");
  const flat = flattenForDocx(categoryCode, basename, data, displaySamples, records);
  // 成品 PDF 由 print 渲染服务产出，浏览器跨域直连取 blob；flat（数据装配单一
  // 来源）投影到 schema fieldKeys 后作 fields 载荷。
  const blob = await renderPdfViaPrintService({
    basename,
    flat: flat as Record<string, unknown>,
    locale,
    isCancelled,
  });
  if (isCancelled() || !blob) return;
  setPdfBlobUrl(URL.createObjectURL(blob));
}

/** 报告预览：flat 数据装配 → print 渲染服务拍平 → iframe 展示/打印。
 *  模板面（版式/AcroForm）归 print 仓 TemplateRegistry；前端只装数据。
 *  当前报告类别无模板或未登记时，显式提示。 */
export function ReportPreviewModal({ open, receipt, onClose }: Props) {
  // locale（六语化批 2026-12-31 镜像波）：render AL 头与 ORG_INFO 机构栏随 UI 语种
  const { locale } = useI18n();
  // 打印专用 iframe（PDF 分支）：随 pdfUrl 挂载，打印钮分流到 contentWindow.print()
  const printIframeRef = useRef<HTMLIFrameElement>(null);
  const [loading, setLoading] = useState(false);
  // 拖拽（镜像 nextjs 2026-11-30 用户需求）+ 最大化（拖拽位移随最大化清零，
  // useDialogMaximize 接 dragStyle 与其他弹窗同款接线）
  const { panelStyle: dragStyle, onHeaderPointerDown } = useDialogDrag();
  const { maximized, toggleMaximize, panelStyle } = useDialogMaximize(dragStyle);
  const [error, setError] = useState<string | null>(null);
  const [noTemplate, setNoTemplate] = useState(false);
  // 刷新钮（2026-11-27 统一对话框头，镜像 nextjs 同名弹窗）：bump 重跑预览渲染 effect
  const [reloadTick, setReloadTick] = useState(0);
  // PDF 分支产物 blob URL：iframe 展示；重渲染/关闭时 revoke 防泄漏
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const pdfUrlRef = useRef<string | null>(null);
  // 类别级扩展属性补录弹窗（M03.F01.I07）：当 reportName.extFields 非空且当前样品
  // 未覆盖对应 key 时，先弹补录窗，提交后再渲染预览。
  //（nextjs 已于 2026-12-01 退役补录窗；本仓镜像退役挂账 ext 维护对齐批，非本批面。）
  const [extModalOpen, setExtModalOpen] = useState(false);
  const [extDraftReady, setExtDraftReady] = useState<Record<string, string> | null>(null);
  const [extDraftSample, setExtDraftSample] = useState<Sample | null>(null);
  const [extDraftFields, setExtDraftFields] = useState<ExtFieldDefLike[]>([]);

  // useCallback 钉稳身份：renderPreview（effect 内调用）闭包捕获了本函数，
  // 每渲染新建身份会把 renderPreview 拖成 exhaustive-deps 必列依赖
  const setPdfBlobUrl = useCallback((url: string) => {
    if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
    pdfUrlRef.current = url;
    setPdfUrl(url);
  }, []);
  // useCallback 钉稳身份：effect cleanup 引用它，exhaustive-deps 才不把
  // 整个 effect 拖进缺失依赖报错
  const revokePdfUrl = useCallback(() => {
    if (pdfUrlRef.current) URL.revokeObjectURL(pdfUrlRef.current);
    pdfUrlRef.current = null;
    setPdfUrl(null);
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const run = async () => {
      setError(null);
      setLoading(true);
      try {
        // 模板链主数据（RN/参数/技术要求）SDK 装载后再取模板路径；
        // 失败走统一 catch 设 error 态（fail-fast，不吞）。
        await initReportTemplateData();
        // 登记面判定（与 renderPreview 共用 registeredBasename 单一来源）：
        // templatePath 无 → 「暂无报告模板」；有但 PDF_TEMPLATES 未登记 →
        // renderPreview 显式报「模板未登记」（docx 退役，无第三条路径）。
        const hasTemplate = pickTemplateUrl(receipt.categoryCode) !== null;
        if (!hasTemplate) {
          setNoTemplate(true);
          return;
        }
        setNoTemplate(false);
        // 样品并发拉取；检测记录按样品归集（见 recordsOfSamples）。
        const samples = await samplesListSamples({
          receiptId: receipt.id,
          page: 1,
          pageSize: 100,
        })
          .then((r) => r.data.items ?? [])
          .catch(() => [] as Sample[]);
        const records = await recordsOfSamples(samples.map((s) => s.id));
        // per-locale 机构信息（六语化批 2026-12-31 镜像波）：报告头机构栏随 UI
        // 语种出对应译名，替换原 org=null 恒空缺口（真源=lab-nextjs org-info.ts）。
        const org: OrgInfo = ORG_INFO[locale];

        // 类别级扩展属性补录决策：当前类别若有 extFields 且首个样品未覆盖，
        // 弹窗先开；保存后再继续渲染。
        const extFields = extFieldsFor(receipt.categoryCode);
        const firstSample = samples[0] ?? null;
        const needExt =
          extFields.length > 0 &&
          !!firstSample &&
          extFields.some(
            (f) => f.source !== "receipt" && !(firstSample.ext && firstSample.ext[f.key]),
          );
        if (needExt && firstSample) {
          setExtDraftFields(extFields);
          setExtDraftSample(firstSample);
          setExtDraftReady(firstSample.ext ?? {});
          setExtModalOpen(true);
          setLoading(false);
          return;
        }

        if (cancelled) return;
        await renderPreview({
          categoryCode: receipt.categoryCode,
          samples,
          records,
          org,
          locale,
          receipt,
          setPdfBlobUrl,
          isCancelled: () => cancelled,
        });
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : "预览失败");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
      // PDF blob URL 生命周期：effect 重跑（刷新钮/换单）或弹窗关闭/卸载时 revoke，
      // 防 blob 泄漏（下一次渲染会 createObjectURL 新 URL）
      revokePdfUrl();
    };
    // locale 入 deps：弹窗开着切语种 → 预览整链重跑（AL 头与 org 六语同步翻语，
    // 不留旧语预览）——六语化批 2026-12-31 镜像波，正典=lab-nextjs
  }, [open, receipt, reloadTick, locale, revokePdfUrl, setPdfBlobUrl]);

  // 补录提交：合并 ext → 调 PUT /api/samples/:id/ext → 用合并后的 samples 重新渲染。
  async function handleExtSubmit(mergedExt: Record<string, string>): Promise<void> {
    const target = extDraftSample;
    if (!target) {
      setExtModalOpen(false);
      return;
    }
    try {
      setLoading(true);
      await samplesUpdateSampleExt(target.id, { ext: mergedExt });
      const updatedSamples: Sample[] = [{ ...target, ext: mergedExt }];
      // 重新拉一次该样品的 records；org 同样 per-locale（见 run() 注释）。
      const records = await recordsOfSamples(updatedSamples.map((s) => s.id));
      await renderPreview({
        categoryCode: receipt.categoryCode,
        samples: updatedSamples,
        records,
        org: ORG_INFO[locale],
        locale,
        receipt,
        setPdfBlobUrl,
        isCancelled: () => false,
      });
      setExtModalOpen(false);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "保存补录失败");
    } finally {
      setLoading(false);
    }
  }

  // 打印分流：PDF 分支 → 打印专用 iframe 的 contentWindow.print()
  //（iframe 随 pdfUrl 常驻挂载，点击时其文档早已加载完）。docx 退役后 PDF 是
  // 唯一预览形态：pdfUrl 未就绪（加载中/报错）时打印钮无事可做，直接放弃
  //（不降级整页 window.print——那会把弹窗外壳整页打出来）。
  function handlePrint(): void {
    if (!pdfUrl) return;
    const win = printIframeRef.current?.contentWindow;
    // contentWindow 缺失是异常态（iframe 随 pdfUrl 常驻挂载）——报错并放弃，
    // 不静默降级 window.print()
    if (!win) {
      console.error(
        "打印分流失败：PDF 预览已就绪但打印 iframe 的 contentWindow 缺失，已放弃打印（不降级整页打印）",
        { pdfUrl },
      );
      return;
    }
    win.print();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-70 p-4">
      {/* 打印样式：A4 零边距，仅 #report-print-wrap 可见。
          PDF 分支（唯一形态）：report-print-wrap = iframe 绝对定位 wrapper。 */}
      <style>{`
        @media print {
          @page { size: A4; margin: 0; }
          body * { visibility: hidden; }
          #report-print-wrap, #report-print-wrap * { visibility: visible; }
          #report-print-wrap {
            position: fixed; left: 0; top: 0; margin: 0; padding: 0;
            box-shadow: none !important;
          }
        }
      `}</style>
      <div
        style={panelStyle}
        className={`bg-white shadow-xl w-full flex flex-col ${
          maximized
            ? "h-full max-h-full max-w-none rounded-none"
            : // 2026-12-02 用户「高度再高一点」镜像 nextjs：min-h 抬至 92vh（PDF
              // wrapper absolute inset-0 后面板实际停在 min-h 地板上）
              "rounded-lg max-w-5xl max-h-[94vh] min-h-[92vh]"
        }`}
      >
        <header
          className="flex items-center justify-between px-5 py-3 border-b cursor-move select-none"
          onPointerDown={onHeaderPointerDown}
        >
          <h2 className="text-base font-semibold">
            报告预览{receipt.commissionCode ? ` — ${receipt.commissionCode}` : ""}
          </h2>
          {/* 2026-11-27 统一对话框头（镜像 nextjs）：刷新 + 最大化/恢复 + 打印 + 关闭；
              底部 footer 按钮组随打印走标题栏退役（2026-11-30 用户反馈同款形状） */}
          <DialogHeaderActions
            onClose={onClose}
            maximized={maximized}
            onToggleMaximize={toggleMaximize}
            onRefresh={() => setReloadTick((t) => t + 1)}
            onPrint={handlePrint}
          />
        </header>

        {noTemplate ? (
          <div className="p-10 text-center text-gray-500">
            当前报告类别（{receipt.categoryCode || "—"}）暂无报告模板。
            <br />
            模板版式与 AcroForm 域归 print 渲染服务登记面（PDF_TEMPLATES 与 print 仓
            TemplateRegistry 一一对应），增删模板先落 print 仓再回前端改名单。
          </div>
        ) : (
          <>
            {error && (
              <div className="px-5 py-2 text-sm text-red-600 bg-red-50">{error}</div>
            )}

            {/* PDF 预览数据区：docx 退役后只有 iframe 一个形态（加载态行内提示，
                报错态红条在门控外，报错态数据区无正文）。 */}
            <div className="relative flex-1 min-h-0">
              {loading && <div className="text-sm text-gray-500 p-4">生成预览中...</div>}
              {!loading && pdfUrl ? (
                // 成品 PDF 直接 iframe 贴满数据区；wrapper 绝对定位 inset-0
                // 填充包含块，不依赖百分比高度链。
                <div id="report-print-wrap" className="absolute inset-0 bg-white">
                  <iframe
                    src={pdfUrl}
                    title="报告预览 PDF"
                    className="block"
                    style={{ width: "100%", height: "100%", border: "none" }}
                  />
                </div>
              ) : null}
              {/* 非 loading 非 pdfUrl = 报错态：红条已在门控外展示，数据区无正文 */}
              {pdfUrl && (
                // 打印专用 iframe：与预览 iframe 同 blob 但独立节点。
                // 不用 display:none——Chrome 对其 contentWindow.print() 会静默失败；
                // visibility:hidden + 1px 固定定位是稳妥形状（可打印且不可见）。
                <iframe
                  ref={printIframeRef}
                  src={pdfUrl}
                  title="报告打印 PDF"
                  aria-hidden="true"
                  tabIndex={-1}
                  style={{
                    position: "fixed",
                    right: 0,
                    bottom: 0,
                    width: "1px",
                    height: "1px",
                    opacity: 0,
                    border: "none",
                    visibility: "hidden",
                  }}
                />
              )}
            </div>
          </>
        )}
      </div>
      <SampleExtFieldsModal
        open={extModalOpen}
        extFields={extDraftFields}
        initialExt={extDraftReady ?? undefined}
        onSubmit={handleExtSubmit}
        onCancel={() => setExtModalOpen(false)}
        loading={loading}
      />
    </div>
  );
}

export default ReportPreviewModal;

/**
 * 预览用：把首个样品的 `sampleName` 合成成 `${model} ${grade} ${brand}`，
 * 直接取 `Sample.model/grade/brand`（SampleManagerModal 已收集）。
 * 兼容：若 ext 仍残留旧 extFields 补录值（sampleModel/sampleGrade/sampleBrand），
 * 优先 ext（历史数据迁移期）。不改 DB；只改本次预览用的内存对象。
 */
export function applyComposedSampleName(samples: Sample[]): Sample[] {
  if (samples.length === 0) return samples;
  const s0 = samples[0]!;
  const ext = (s0 as unknown as { ext?: Record<string, string> }).ext ?? {};
  const model = ext.sampleModel ?? s0.model ?? "";
  const grade = ext.sampleGrade ?? s0.grade ?? "";
  const brand = ext.sampleBrand ?? s0.brand ?? "";
  const composed = [model, grade, brand].filter((p) => p.trim() !== "").join(" ");
  if (!composed) return samples;
  const updated: Sample = { ...s0, sampleName: composed } as Sample;
  return [updated, ...samples.slice(1)];
}
