// refdata-i18n en 残留收口④（镜像 nextjs a088eee 面④）：接样单详情 12 字段
// 孪生接线 dom 测试（react 仓）。五语 tour 截图实付（2026-12-30）：详情字段区
// 委托单位/工程名称/见证人员等裸基列渲染。
// react 结构差异：nextjs 的 ReceiptDetailPage（接样信息字段区）+ ReceiptDetail
// （样品轴）两文件在 react 合一为 ReceiptDetail.tsx（feature 层，含字段区 +
// 流程时间线 + 检测数据区）；样品轴在本仓归 SampleManagerModal（另文件覆盖）。
// 本测试钉住：12 详情字段经 pickI18n 按 locale 取孪生值，zh-CN 基线直出。
// mock 方式照 refdataI18n.dom.test.tsx 正典：密封 axios adapter。工程设施测试，
// 不挂业务 fn ID。findBy* 显式传 { timeout }（正典纪律）。
import { describe, expect, beforeEach, afterEach, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { ReceiptDetail } from "@/features/receipts/ReceiptDetail";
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
        `receiptDetailI18n.dom.test: unrouted ${method.toUpperCase()} ${url}`,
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

const receiptRow = {
  id: "rc-i18n-9",
  commissionCode: "WS-2026-F0009",
  commissionDate: "2026-07-29",
  flowStatus: "receiving" as const,
  flowHistory: [],
  // 12 孪生字段（11 详情区 + projectName）
  projectName: "工程项目丙",
  projectNameI18n: { en: "Project C" },
  clientUnit: "委托单位丙",
  clientUnitI18n: { en: "Client Unit C" },
  buildingUnit: "建设单位丙",
  buildingUnitI18n: { en: "Building Unit C" },
  supervisorUnit: "监理单位丙",
  supervisorUnitI18n: { en: "Supervisor Unit C" },
  constructionUnit: "施工单位丙",
  constructionUnitI18n: { en: "Construction Unit C" },
  witnessUnit: "见证单位丙",
  witnessUnitI18n: { en: "Witness Unit C" },
  witness: "见证人丙",
  witnessI18n: { en: "Witness C" },
  inspector: "取样人丙",
  inspectorI18n: { en: "Inspector C" },
  samplingLocation: "取样地点丙",
  samplingLocationI18n: { en: "Sampling Location C" },
  receivedBy: "收样员丙",
  receivedByI18n: { en: "Receiver C" },
  testCategory: "见证取样",
  testCategoryI18n: { en: "Witness sampling" },
  sampleSource: "施工现场",
  sampleSourceI18n: { en: "Job site" },
  // 收口收尾补钉：处理人展示面（bdf5216 同期漏点，sweep 补接）
  assigneeName: "处理人丙",
  assigneeNameI18n: { en: "Assignee C" },
  categoryCode: "RN01",
  contractId: "c-3",
  result: null,
};

function installDetailRoutes() {
  routes = [
    {
      method: "get",
      pattern: /\/api\/receipts\/rc-i18n-9$/,
      body: receiptRow,
    },
    { method: "get", pattern: /\/api\/samples$/, body: { items: [], total: 0 } },
  ];
}

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={["/receipts/rc-i18n-9"]}>
      <Routes>
        <Route path="/receipts/:id" element={<ReceiptDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("接样单详情 12 字段孪生接线（refdata-i18n en 残留收口④）", () => {
  it("locale=en：12 详情字段渲染英文孪生，zh 基列不出现", async () => {
    installDetailRoutes();
    setLocale("en");
    renderDetail();

    // 数据到达锚（en 标题文案=Receipt Detail — ...，与 zh 不同，不用标题锚）
    expect(
      await screen.findByText("Client Unit C", undefined, { timeout: 5000 }),
    ).toBeTruthy();
    for (const en of [
      "Project C",
      "Client Unit C",
      "Building Unit C",
      "Supervisor Unit C",
      "Construction Unit C",
      "Witness Unit C",
      "Witness C",
      "Inspector C",
      "Sampling Location C",
      "Receiver C",
      "Witness sampling",
      "Job site",
      "Assignee C",
    ]) {
      expect(screen.getByText(en)).toBeTruthy();
    }
    for (const zh of ["工程项目丙", "委托单位丙", "见证人丙", "施工现场", "处理人丙"]) {
      expect(screen.queryByText(zh)).toBeNull();
    }
  });

  it("zh-CN：基列直出（孪生无 zh-CN 键天然回落）", async () => {
    installDetailRoutes();
    renderDetail();

    // 数据到达锚（详情字段区渲染即数据已到）
    expect(
      await screen.findByText("委托单位丙", undefined, { timeout: 5000 }),
    ).toBeTruthy();
    for (const zh of [
      "工程项目丙",
      "委托单位丙",
      "建设单位丙",
      "监理单位丙",
      "施工单位丙",
      "见证单位丙",
      "见证人丙",
      "取样人丙",
      "取样地点丙",
      "收样员丙",
      "见证取样",
      "施工现场",
      "处理人丙",
    ]) {
      expect(screen.getByText(zh)).toBeTruthy();
    }
    expect(screen.queryByText("Project C")).toBeNull();
    expect(screen.queryByText("Client Unit C")).toBeNull();
  });
});
