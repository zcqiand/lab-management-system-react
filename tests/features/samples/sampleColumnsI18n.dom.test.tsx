// refdata-i18n en 残留收口⑤（镜像 nextjs a088eee 面⑤）：样品轴孪生列接线
// dom 测试（react 仓）。五语 tour 截图实付（2026-12-30）：样品表规格/厂家/
// 部位裸基列渲染。
// react 结构差异：nextjs 的 ReceiptDetail 样品轴（样品页签 + 样品详情 5 字段）
// 在 react 对应面 = SampleManagerModal 样品表（规格/型号/等级/牌号 组合列 +
// 生产厂家 + 结构部位 + 代表数量）；nextjs 面里的 sampleName/supplyUnit 本仓
// 表格不渲染（表单回填态，非展示面）→ 不在本批。
// 本测试钉住：specification/manufacturer/structuralPart 经 pickI18n 按 locale
// 取孪生值；缺键行回退基列；zh-CN 基线直出。
// mock 方式照 refdataI18n.dom.test.tsx 正典：密封 axios adapter。工程设施测试，
// 不挂业务 fn ID。findBy* 显式传 { timeout }（正典纪律）。
import { describe, expect, beforeEach, afterEach, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { SampleManagerModal } from "@/features/samples/SampleManagerModal";
import { DEFAULT_LOCALE, setLocale } from "@/i18n";

interface Route {
  method: string;
  pattern: RegExp;
  body: unknown;
}
let routes: Route[] = [];
const originalAdapter = axios.defaults.adapter;

const okResp = (body: unknown): AxiosResponse =>
  ({
    data: body,
    status: 200,
    statusText: "OK",
    headers: {},
    config: {} as InternalAxiosRequestConfig,
  }) as AxiosResponse;

beforeEach(() => {
  cleanup();
  setLocale(DEFAULT_LOCALE);
  routes = [];
  axios.defaults.adapter = ((config: InternalAxiosRequestConfig) => {
    const url = String(config.url ?? "");
    const method = String(config.method ?? "").toLowerCase();
    for (let i = routes.length - 1; i >= 0; i -= 1) {
      const r = routes[i]!;
      if (r.method === method && r.pattern.test(url)) {
        return Promise.resolve(okResp(structuredClone(r.body)));
      }
    }
    return Promise.reject(
      new AxiosError(
        `sampleColumnsI18n.dom.test: unrouted ${method.toUpperCase()} ${url}`,
        AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        { status: 404, data: {}, headers: {} } as unknown as AxiosResponse,
      ),
    );
  }) as unknown as typeof axios.defaults.adapter;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  axios.defaults.adapter = originalAdapter;
  setLocale(DEFAULT_LOCALE);
});

const RECEIPT = {
  id: "rc-i18n-5",
  commissionCode: "WS-2026-F0005",
  categoryCode: "RN01",
} as never;

// 样品1：三字段有 en 孪生；样品2：全缺 en 键（回退基列不跨语言）
const sampleRows = [
  {
    id: "sp-i18n-1",
    sampleCode: "YP-2026-F0005-01",
    specification: "标准规格甲",
    specificationI18n: { en: "Standard spec A" },
    model: "",
    grade: "",
    brand: "",
    manufacturer: "生产厂家甲",
    manufacturerI18n: { en: "Manufacturer A" },
    structuralPart: "结构部位甲",
    structuralPartI18n: { en: "Structural part A" },
    representQuantity: "100",
    // 收口收尾补钉：代表数量列（bdf5216 同期漏点，sweep 补接）
    representQuantityI18n: { en: "Rep 100 t" },
  },
  {
    id: "sp-i18n-2",
    sampleCode: "YP-2026-F0005-02",
    specification: "未灌译文规格",
    model: "",
    grade: "",
    brand: "",
    manufacturer: "生产厂家乙",
    structuralPart: "结构部位乙",
    representQuantity: "200",
  },
];

function installSampleRoutes() {
  routes = [
    {
      method: "get",
      pattern: /\/api\/samples$/,
      body: { items: sampleRows, page: 1, pageSize: 100, total: 2 },
    },
    { method: "get", pattern: /\/api\/report-names$/, body: { items: [], total: 0 } },
    {
      method: "get",
      pattern: /\/api\/report-name-interfaces$/,
      body: { items: [], total: 0 },
    },
    { method: "get", pattern: /\/api\/catalog\/models$/, body: { items: [], total: 0 } },
    { method: "get", pattern: /\/api\/catalog\/specs$/, body: { items: [], total: 0 } },
    { method: "get", pattern: /\/api\/catalog\/grades$/, body: { items: [], total: 0 } },
    { method: "get", pattern: /\/api\/catalog\/brands$/, body: { items: [], total: 0 } },
  ];
}

describe("样品表孪生列接线（refdata-i18n en 残留收口⑤）", () => {
  it("locale=en：规格/厂家/部位渲染英文孪生，zh 基列不出现；缺键样品回退基列", async () => {
    installSampleRoutes();
    setLocale("en");
    render(<SampleManagerModal receipt={RECEIPT} onClose={() => {}} />);

    // 行就绪锚（样品列表到达）
    expect(
      await screen.findByText("YP-2026-F0005-01", undefined, { timeout: 5000 }),
    ).toBeTruthy();
    expect(screen.getByText("Standard spec A")).toBeTruthy();
    expect(screen.getByText("Manufacturer A")).toBeTruthy();
    expect(screen.getByText("Structural part A")).toBeTruthy();
    expect(screen.getByText("Rep 100 t")).toBeTruthy();
    expect(screen.queryByText("100")).toBeNull();
    // 缺 en 键样品：回退基列（不跨语言）
    expect(screen.getByText("未灌译文规格")).toBeTruthy();
    expect(screen.getByText("生产厂家乙")).toBeTruthy();
    // zh 基列不出现（有孪生的字段）
    expect(screen.queryByText("标准规格甲")).toBeNull();
    expect(screen.queryByText("生产厂家甲")).toBeNull();
    expect(screen.queryByText("结构部位甲")).toBeNull();
  });

  it("zh-CN：基列直出（孪生无 zh-CN 键天然回落）", async () => {
    installSampleRoutes();
    render(<SampleManagerModal receipt={RECEIPT} onClose={() => {}} />);

    expect(
      await screen.findByText("YP-2026-F0005-01", undefined, { timeout: 5000 }),
    ).toBeTruthy();
    expect(screen.getByText("标准规格甲")).toBeTruthy();
    expect(screen.getByText("生产厂家甲")).toBeTruthy();
    expect(screen.getByText("结构部位甲")).toBeTruthy();
    expect(screen.getByText("100")).toBeTruthy();
    expect(screen.queryByText("Standard spec A")).toBeNull();
    expect(screen.queryByText("Manufacturer A")).toBeNull();
  });
});
