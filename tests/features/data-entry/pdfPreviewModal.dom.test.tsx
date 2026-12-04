// 报告预览 print 直连批（fn-ID: M03.F09.I03）——ReportPreviewModal PDF 分支
// （2026-12-03 镜像 nextjs「docx 兜底整体退役」批换调：docx-preview 本地管线
// 退役，渲染唯一路径 = print 渲染服务 5215 SPA 直连，print 侧 CORS 白名单放行
// 本仓 origin；与 nextjs 的差异仅在传输面——nextjs 走同源薄代理，本仓跨域直连）。
//
// 行为标准：
//  - RN templatePath 的 basename 在 PDF_TEMPLATES 登记且 print manifest 反查命中
//    → 三步链 GET /api/print/templates → GET /templates/{code}/schema →
//    POST /render {templateCode, fields} → PDF blob → 弹窗 iframe（blob: URL）；
//    Bearer JWT 随直连请求透传（与 axios 拦截器同源 lab.accessToken）；
//  - templatePath 缺失 → 「暂无报告模板」；登记面外（PDF_TEMPLATES 或 print
//    manifest 任一不含）→ 显式「模板未登记」（禁前缀推导兜底）；
//  - print 5xx/不可达 → 显式「打印服务不可达」（不静默降级，docx 兜底已死）。
// 网络全 mock：SDK（axios 取数面）逐函数 vi.mock，print 直连（全局 fetch）stub
// 拦截——本文件只测弹窗分支接线与直连载荷形状，不依赖真 nextjs/print 存活。
import { describe, expect, beforeEach, afterEach, vi, beforeAll } from "vitest";
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react";
import { fnTest } from "../../fn";
import { ReportPreviewModal } from "@/features/data-entry/ReportPreviewModal";
import { PDF_TEMPLATES } from "@/data/templates/manifests";
import { TOKEN_STORAGE_KEYS } from "@/api/contracts";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";
import type { Sample } from "@/api/endpoints/model/sample";

vi.setConfig({ testTimeout: 20_000 });

const PILOT_BASENAME = "105_混凝土抗压强度检测报告";
const UNREGISTERED_BASENAME = "999_未登记占位模板";
const PRINT_BASE = "http://localhost:5215"; // .env.test VITE_PRINT_API_URL

// —— SDK（axios 取数面）打桩：RN 主数据 / 样品 / 检测记录三处，默认可按用例覆写 ——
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
// init seed 链的剩余两取数（reportTemplateSeed.initReportTemplateSeed 无参路径）
// 同样 mock——本文件零真网（真 nextjs :5201 返回形状随鉴权态漂移，TECH_REQS 非
// 数组时错误文案顶掉「模板未登记」断言面，实锤见 2026-12-03 首航）。
vi.mock("@/api/endpoints/technical-requirements/technical-requirements", () => ({
  technicalRequirementsListTechnicalRequirements: () => Promise.resolve({ data: [] }),
}));
vi.mock("@/api/endpoints/inspection-dictionary/inspection-dictionary", () => ({
  inspectionDictionaryListParameters: () => Promise.resolve({ data: { items: [] } }),
}));

// —— print 直连（全局 fetch）打桩：按 URL 分流三端点，render 载荷可捕获 ——
const RENDER_PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e]);
const SCHEMA_KEYS = ["jgmc", "bgmc", "wtdw", "bgbh", "p0_ybbh", "p0_kyqd0"];
let renderBodies: Array<{ templateCode: unknown; fields: Record<string, unknown> }> = [];
let authHeaders: Array<string | null> = [];
/** 用例可覆写：manifest 行 / render 响应工厂。 */
let manifestRows: Array<{ code: string; fileName: string }> = [];
let renderResponseFactory: () => Response = () =>
  new Response(RENDER_PDF_BYTES as unknown as BodyInit, {
    headers: { "Content-Type": "application/pdf" },
  });

function installPrintFetchStub(): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof URL ? input : input);
      const path = url.startsWith(PRINT_BASE) ? url.slice(PRINT_BASE.length) : url;
      if (path === "/api/print/templates") {
        authHeaders.push(
          (init?.headers as Record<string, string> | undefined)?.Authorization ?? null,
        );
        return new Response(JSON.stringify(manifestRows), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (path.startsWith("/api/print/templates/") && path.endsWith("/schema")) {
        const code = path.split("/")[3]!;
        return new Response(JSON.stringify({ code, fieldKeys: SCHEMA_KEYS }), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (path === "/api/print/render") {
        authHeaders.push(
          (init?.headers as Record<string, string> | undefined)?.Authorization ?? null,
        );
        renderBodies.push(JSON.parse(String(init?.body)) as never);
        return renderResponseFactory();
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

/** 置默认场景：试点 RN（105 登记面内）+ 单样品 + print manifest 命中。 */
function seedPilotScenario(): void {
  reportNamesRows.length = 0;
  sampleRows.length = 0;
  testRecordRows.length = 0;
  renderBodies = [];
  authHeaders = [];
  manifestRows = [{ code: "105", fileName: `${PILOT_BASENAME}.pdf` }];
  renderResponseFactory = () =>
    new Response(RENDER_PDF_BYTES as unknown as BodyInit, {
      headers: { "Content-Type": "application/pdf" },
    });
  reportNamesRows.push({
    code: "RN-105-1",
    name: "混凝土抗压强度",
    fullName: "混凝土抗压强度检测报告",
    templatePath: `${PILOT_BASENAME}.docx`,
  });
  sampleRows.push(sample() as unknown as Record<string, unknown>);
}

beforeEach(() => {
  cleanup();
  createdUrls.length = 0;
  revokedUrls.length = 0;
  installPrintFetchStub();
  seedPilotScenario();
  // 直连 Bearer 与 axios 拦截器同源：预置 token 验透传
  localStorage.setItem(TOKEN_STORAGE_KEYS.accessToken, "jwt-test-token");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ReportPreviewModal print 直连分支（M03.F09.I03）", () => {
  fnTest(
    ["M03.F09.I03"],
    "试点模板：三步链直连 print → 渲染 iframe（blob URL），render 载荷带 templateCode 且 Bearer 透传",
    async () => {
      render(
        <ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />,
      );

      await waitFor(() => {
        expect(screen.getByText("生成预览中...")).toBeInTheDocument();
      });

      await waitFor(() => {
        const iframe = document.querySelector('iframe[title="报告预览 PDF"]');
        expect(iframe, "PDF 分支应渲染预览 iframe").toBeTruthy();
        expect((iframe as HTMLIFrameElement).src).toMatch(/^blob:/);
      });
      // render 载荷：templateCode 来自 print manifest 反查（basename 全等）
      expect(renderBodies.length).toBeGreaterThanOrEqual(1);
      expect(renderBodies[0]!.templateCode).toBe("105");
      // fields 键面 = schema fieldKeys（投影对称）
      expect(Object.keys(renderBodies[0]!.fields).sort()).toEqual(
        [...SCHEMA_KEYS].sort(),
      );
      // 直连透传 Bearer（print 侧 CORS 白名单 + 认证）
      expect(authHeaders.length).toBeGreaterThanOrEqual(1);
      expect(authHeaders.every((h) => h === "Bearer jwt-test-token")).toBe(true);
    },
  );

  fnTest(
    ["M03.F09.I03"],
    "PDF_TEMPLATES 未登记的模板（999 占位）：显式「模板未登记」，不出 iframe（禁前缀推导兜底）",
    async () => {
      expect(PDF_TEMPLATES).not.toContain(UNREGISTERED_BASENAME);
      reportNamesRows[0]!.templatePath = `${UNREGISTERED_BASENAME}.docx`;
      render(
        <ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />,
      );

      await waitFor(() => {
        expect(document.querySelector(".text-red-600")?.textContent).toContain(
          "模板未登记",
        );
      });
      expect(document.querySelector("iframe")).toBeNull();
    },
  );

  fnTest(
    ["M03.F09.I03"],
    "登记面内（110）但 print manifest 无登记：显式「模板未登记」（print 登记面是第二道门）",
    async () => {
      expect(PDF_TEMPLATES).toContain("110_防水卷材检测报告");
      reportNamesRows[0]!.templatePath = "110_防水卷材检测报告.docx";
      // manifest 只含 105 → 110 反查不命中
      render(
        <ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />,
      );

      await waitFor(() => {
        expect(document.querySelector(".text-red-600")?.textContent).toContain(
          "模板未登记",
        );
      });
      expect(document.querySelector("iframe")).toBeNull();
    },
  );

  fnTest(
    ["M03.F09.I03"],
    "print 上游 503 → 弹窗显式报错「打印服务不可达」（不静默降级、不出 iframe）",
    async () => {
      renderResponseFactory = () =>
        new Response(JSON.stringify({ code: "INTERNAL_ERROR", message: "boom" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      render(
        <ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />,
      );

      await waitFor(() => {
        expect(screen.getByText("打印服务不可达")).toBeInTheDocument();
      });
      expect(document.querySelector("iframe")).toBeNull();
    },
  );

  fnTest(
    ["M03.F09.I03"],
    "RN 无 templatePath → 「暂无报告模板」分支（不走 print、不报错）",
    async () => {
      reportNamesRows[0]!.templatePath = null;
      render(
        <ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />,
      );

      await waitFor(() => {
        expect(screen.getByText(/暂无报告模板/)).toBeInTheDocument();
      });
      expect(document.querySelector("iframe")).toBeNull();
      expect(renderBodies).toHaveLength(0);
    },
  );

  fnTest(["M03.F09.I03"], "关闭弹窗后 blob URL 被 revoke（防泄漏）", async () => {
    const { unmount } = render(
      <ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />,
    );
    await waitFor(() => {
      expect(document.querySelector("iframe")).toBeTruthy();
    });
    const blobUrl = (document.querySelector("iframe") as HTMLIFrameElement).src;
    expect(createdUrls).toContain(blobUrl);
    unmount();
    expect(revokedUrls).toContain(blobUrl);
  });
});

// —— 统一对话框头（2026-12-05 用户需求，镜像 nextjs 同名弹窗接线）：刷新/最大化/拖拽 ——
// 打印与关闭走 DialogHeaderActions（footer 按钮组随 nextjs 2026-11-30 形状退役），
// 其行为（contentWindow.print 分流/报错态放弃）由上方「打印分流」describe 覆盖，
// 此处只测三功能的接线语义。

/** 渲染并等预览就绪（PDF iframe 已挂载）。 */
async function renderSettled(): Promise<void> {
  render(<ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />);
  await waitFor(() => {
    expect(document.querySelector('iframe[title="报告预览 PDF"]')).toBeTruthy();
  });
}

/** 弹窗面板（DialogHeaderActions 所在容器）。 */
function panelEl(): HTMLElement {
  const el = document.querySelector("div.shadow-xl");
  expect(el, "弹窗面板应渲染").toBeTruthy();
  return el as HTMLElement;
}

describe("对话框统一头：刷新/最大化/拖拽（M03.F09.I03）", () => {
  fnTest(
    ["M03.F09.I03"],
    "标题栏「刷新数据」：重跑预览渲染 effect（print render 链再次调用）",
    async () => {
      await renderSettled();
      expect(renderBodies).toHaveLength(1);

      fireEvent.click(screen.getByRole("button", { name: "刷新数据" }));

      await waitFor(() => {
        expect(renderBodies.length).toBeGreaterThanOrEqual(2);
      });
    },
  );

  fnTest(
    ["M03.F09.I03"],
    "标题栏「最大化/恢复」：面板满屏类切换（max-w-none/h-full ↔ max-w-5xl）",
    async () => {
      await renderSettled();
      const panel = panelEl();
      expect(panel.className).toContain("max-w-5xl");

      fireEvent.click(screen.getByRole("button", { name: "最大化" }));
      expect(panel.className).toContain("max-w-none");
      expect(panel.className).toContain("h-full");

      fireEvent.click(screen.getByRole("button", { name: "恢复" }));
      expect(panel.className).toContain("max-w-5xl");
      expect(panel.className).not.toContain("max-w-none");
    },
  );

  fnTest(
    ["M03.F09.I03"],
    "标题栏拖拽：pointer 按下移动后面板施加 translate 位移（cursor-move 头）",
    async () => {
      await renderSettled();
      const header = panelEl().querySelector("header") as HTMLElement;
      expect(header.className).toContain("cursor-move");
      expect(panelEl().style.transform).toBe("");

      fireEvent.pointerDown(header, { button: 0, clientX: 100, clientY: 100 });
      fireEvent.pointerMove(window, { clientX: 140, clientY: 60 });
      fireEvent.pointerUp(window, { clientX: 140, clientY: 60 });

      await waitFor(() => {
        expect(panelEl().style.transform).toBe("translate(40px, -40px)");
      });
    },
  );
});

describe("打印分流（M03.F09.I03）", () => {
  fnTest(
    ["M03.F09.I03"],
    "PDF 路径点「打印」：触发打印专用 iframe 的 contentWindow.print，不调 window.print",
    async () => {
      render(
        <ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />,
      );
      const printIframe = (await waitFor(() => {
        const el = document.querySelector(
          'iframe[title="报告打印 PDF"]',
        ) as HTMLIFrameElement | null;
        expect(el).toBeTruthy();
        return el!;
      })) as HTMLIFrameElement;
      const win = printIframe.contentWindow as (Window & { print?: () => void }) | null;
      expect(win, "jsdom 挂载后的 iframe 应有 contentWindow").toBeTruthy();
      const iframePrint = vi.fn();
      Object.defineProperty(win, "print", {
        value: iframePrint,
        configurable: true,
        writable: true,
      });
      const winPrint = vi.spyOn(window, "print").mockImplementation(() => {});

      fireEvent.click(screen.getByRole("button", { name: "打印" }));

      expect(iframePrint).toHaveBeenCalledTimes(1);
      expect(winPrint).not.toHaveBeenCalled();
      winPrint.mockRestore();
    },
  );

  fnTest(
    ["M03.F09.I03"],
    "报错态（登记面外模板）点「打印」：无操作，不降级整页 window.print()",
    async () => {
      reportNamesRows[0]!.templatePath = `${UNREGISTERED_BASENAME}.docx`;
      render(
        <ReportPreviewModal open receipt={receipt("RN-105-1")} onClose={() => {}} />,
      );
      await waitFor(() => {
        expect(document.querySelector(".text-red-600")?.textContent).toContain(
          "模板未登记",
        );
      });
      const winPrint = vi.spyOn(window, "print").mockImplementation(() => {});

      fireEvent.click(screen.getByRole("button", { name: "打印" }));

      expect(winPrint).not.toHaveBeenCalled();
      winPrint.mockRestore();
    },
  );
});
