// 报告预览语种面镜像批（fn-ID: M03.F09.I03）——Accept-Language 头 + ORG_INFO 六语
// （2026-12-31 四仓镜像波②，正典=lab-nextjs 六语化批 v0.4.0-20261231：render 请求
// 始终带 Accept-Language=<当前 UI locale>（zh-CN 也带；templates/schema 两步不带），
// print 侧按头选模板语种；机构信息 ORG_INFO 本地常量六语化（译名用户批 2026-12-31），
// 模板机构栏随 UI 语种出对应译名，替换原 org 恒 null（机构字段留空）缺口。
// 与 nextjs 的差异仅在传输面：本仓 SPA 直连。）
//
// 行为标准：
//  - 默认 zh-CN：render 请求头 Accept-Language: zh-CN 且 fields.jgmc=中文机构名
//  - setLocale("en") 后开弹窗：AL 头 en 且 jgmc=英文机构名
//  - 弹窗开着切 en：预览整链重跑，第二次 render 带新头与新 jgmc（locale 入 deps）
// 网络全 mock：配方与 pdfPreviewModal.dom.test.tsx 同款（SDK vi.mock + 全局 fetch
// stub 分流三端点），零真网。
import { describe, expect, beforeEach, afterEach, beforeAll, vi } from "vitest";
import { render, cleanup, waitFor } from "@testing-library/react";
import { fnTest } from "../../fn";
import { setLocale } from "@/i18n";
import { ORG_INFO } from "@/features/data-entry/org-info";
import { ReportPreviewModal } from "@/features/data-entry/ReportPreviewModal";
import { TOKEN_STORAGE_KEYS } from "@/api/contracts";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";
import type { Sample } from "@/api/endpoints/model/sample";

vi.setConfig({ testTimeout: 20_000 });

const PILOT_BASENAME = "105_混凝土抗压强度检测报告";
const PRINT_BASE = "http://localhost:5215"; // .env.test VITE_PRINT_API_URL

// —— SDK（axios 取数面）打桩：同 pdfPreviewModal 配方 ——
const reportNamesRows: Array<Record<string, unknown>> = [];
const sampleRows: Array<Record<string, unknown>> = [];
const testRecordRows: Array<Record<string, unknown>> = [];

vi.mock("@/api/endpoints/report-names/report-names", () => ({
  reportNamesListReportNames: () =>
    Promise.resolve({ data: { items: [...reportNamesRows] } }),
  reportNamesListReportNameParameterLinks: () => Promise.resolve({ data: { items: [] } }),
}));
vi.mock("@/api/endpoints/samples/samples", () => ({
  samplesListSamples: () => Promise.resolve({ data: { items: [...sampleRows] } }),
  samplesUpdateSampleExt: () => Promise.resolve({ data: {} }),
}));
vi.mock("@/api/endpoints/test-records/test-records", () => ({
  testRecordsListTestRecords: () =>
    Promise.resolve({ data: { items: [...testRecordRows] } }),
}));
// init seed 链的剩余两取数同 pdfPreviewModal 配方 mock——本文件零真网。
vi.mock("@/api/endpoints/technical-requirements/technical-requirements", () => ({
  technicalRequirementsListTechnicalRequirements: () => Promise.resolve({ data: [] }),
}));
vi.mock("@/api/endpoints/inspection-dictionary/inspection-dictionary", () => ({
  inspectionDictionaryListParameters: () => Promise.resolve({ data: { items: [] } }),
}));

// —— print 直连（全局 fetch）打桩：render 捕获 AL 头与载荷；templates/schema 捕获
// 全量 headers 面（断言 AL 头不外溢到非 render 步） ——
const RENDER_PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);
const SCHEMA_KEYS = ["jgmc", "bgmc", "wtdw", "bgbh", "p0_ybbh", "p0_kyqd0"];
let renderBodies: Array<{ templateCode: unknown; fields: Record<string, unknown> }> = [];
/** 仅 render 请求的 Accept-Language 值（逐次 push）。 */
let alHeaders: Array<string | null> = [];
/** templates / schema 请求的 headers 全量键面（断言无 Accept-Language）。 */
let nonRenderHeaderKeys: Array<string[]> = [];
let manifestRows: Array<{ code: string; fileName: string }> = [];

function installPrintFetchStub(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const path = url.startsWith(PRINT_BASE) ? url.slice(PRINT_BASE.length) : url;
      const headerKeys = Object.keys(
        (init?.headers as Record<string, string> | undefined) ?? {},
      );
      if (path === "/api/print/templates") {
        nonRenderHeaderKeys.push(headerKeys);
        return new Response(JSON.stringify(manifestRows), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (path.startsWith("/api/print/templates/") && path.endsWith("/schema")) {
        const code = path.split("/")[3]!;
        nonRenderHeaderKeys.push(headerKeys);
        return new Response(JSON.stringify({ code, fieldKeys: SCHEMA_KEYS }), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (path === "/api/print/render") {
        alHeaders.push(
          (init?.headers as Record<string, string> | undefined)?.["Accept-Language"] ??
            null,
        );
        renderBodies.push(JSON.parse(String(init?.body)) as never);
        return new Response(RENDER_PDF_BYTES as unknown as BodyInit, {
          headers: { "Content-Type": "application/pdf" },
        });
      }
      throw new Error(`print fetch stub 未覆盖的 URL：${url}`);
    }),
  );
}

// jsdom 不实现 URL.createObjectURL/revokeObjectURL——挂可观察 mock。
const createdUrls: string[] = [];
const revokedUrls: string[] = [];
let blobCounter = 0;
beforeAll(() => {
  const urlCtor = URL as unknown as {
    createObjectURL?: (b: Blob) => string;
    revokeObjectURL?: (u: string) => void;
  };
  urlCtor.createObjectURL = () => {
    const u = `blob:mock-${++blobCounter}`;
    createdUrls.push(u);
    return u;
  };
  urlCtor.revokeObjectURL = (u: string) => {
    revokedUrls.push(u);
  };
});

function receipt(categoryCode: string): SampleReceipt {
  return {
    id: "rc-pdf-1",
    contractId: "c-1",
    commissionCode: "WT-PDF-001",
    commissionDate: "2026-11-30",
    categoryCode,
    receivedBy: "实验员",
    sampleSource: "施工送检",
    testCategory: "委托检验",
    flowStatus: "data_entry",
    flowHistory: [],
    createdAt: "2026-11-30T00:00:00Z",
    updatedAt: "2026-11-30T00:00:00Z",
  } as unknown as SampleReceipt;
}

function sample(): Sample {
  return {
    id: "s-pdf-1",
    sampleCode: "YB-PDF-1",
    receiptId: "rc-pdf-1",
    ext: {},
  } as unknown as Sample;
}

function seedPilotScenario(): void {
  reportNamesRows.length = 0;
  sampleRows.length = 0;
  testRecordRows.length = 0;
  renderBodies = [];
  alHeaders = [];
  nonRenderHeaderKeys = [];
  manifestRows = [{ code: "105", fileName: `${PILOT_BASENAME}.pdf` }];
  reportNamesRows.push({
    code: "RN-105-1",
    name: "混凝土抗压强度",
    fullName: "混凝土抗压强度检测报告",
    templatePath: `${PILOT_BASENAME}.docx`,
  });
  sampleRows.push(sample() as unknown as Record<string, unknown>);
}

/** 本文件挂载的 wrapper——locale 已入 effect deps，泄漏未卸载的组件会在下一用例
 * setLocale 时重跑渲染污染共享捕获数组（③首渲计数 3≠1 假红，vue 仓实付教训），
 * afterEach 必须全部卸载。 */
const mounted: Array<() => void> = [];

function mountModal(): void {
  const { unmount } = render(
    <ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />,
  );
  mounted.push(unmount);
}

/** 等首个 render 落地（iframe 挂 blob URL）。 */
async function untilPreviewIframe(): Promise<void> {
  await waitFor(() => {
    const iframe = document.querySelector('iframe[title="报告预览 PDF"]');
    expect(iframe, "PDF 分支应渲染预览 iframe").toBeTruthy();
    expect((iframe as HTMLIFrameElement).src).toMatch(/^blob:/);
  });
}

beforeEach(() => {
  cleanup();
  createdUrls.length = 0;
  revokedUrls.length = 0;
  installPrintFetchStub();
  seedPilotScenario();
  localStorage.setItem(TOKEN_STORAGE_KEYS.accessToken, "jwt-test-token");
  // 语种状态回默认（i18n 内核模块态跨用例存活）
  setLocale("zh-CN");
});

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount();
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ReportPreviewModal 语种面（M03.F09.I03 镜像批）", () => {
  fnTest(
    ["M03.F09.I03"],
    "默认 zh-CN：render 请求带 Accept-Language: zh-CN 且 jgmc 为中文机构名；templates/schema 不带该头",
    async () => {
      mountModal();
      await untilPreviewIframe();

      expect(renderBodies.length).toBeGreaterThanOrEqual(1);
      expect(alHeaders[0]).toBe("zh-CN");
      // zh-CN 值保真：原单例值逐字（勿重译）
      expect(ORG_INFO["zh-CN"].orgName).toBe("中国建筑检测中心");
      expect(renderBodies[0]!.fields.jgmc).toBe(ORG_INFO["zh-CN"].orgName);
      // AL 头不外溢：templates/schema 请求头键面无 Accept-Language
      expect(nonRenderHeaderKeys.length).toBeGreaterThanOrEqual(2);
      expect(nonRenderHeaderKeys.every((keys) => !keys.includes("Accept-Language"))).toBe(
        true,
      );
    },
  );

  fnTest(
    ["M03.F09.I03"],
    "setLocale('en') 后开弹窗：AL 头 en 且 jgmc 为英文机构名",
    async () => {
      setLocale("en");
      mountModal();
      await untilPreviewIframe();

      expect(renderBodies.length).toBeGreaterThanOrEqual(1);
      expect(alHeaders[0]).toBe("en");
      expect(renderBodies[0]!.fields.jgmc).toBe("China Building Testing Center");
    },
  );

  fnTest(
    ["M03.F09.I03"],
    "弹窗开着切 en：预览整链重跑，第二次 render 带新头与新 jgmc（locale 入 deps）",
    async () => {
      mountModal();
      await untilPreviewIframe();
      expect(renderBodies.length).toBe(1);

      setLocale("en");
      await waitFor(() => {
        expect(renderBodies.length).toBeGreaterThanOrEqual(2);
      });

      expect(alHeaders[1]).toBe("en");
      expect(renderBodies[1]!.fields.jgmc).toBe("China Building Testing Center");
    },
  );
});
