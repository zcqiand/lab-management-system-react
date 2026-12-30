// refdata-i18n en 残留收口③（镜像 nextjs a088eee 面③）：FlowStagePage 列表
// 孪生列接线 dom 测试（react 仓）。五语 tour 截图实付（2026-12-30）：接样/
// 审核/批准等 FlowStage 同构页的 Test Category / Received By 列裸基列渲染
// （sample_receipts 表 test_category_i18n/received_by_i18n 已有 en 数据）。
// react 适配点（对照 flowStagePage.dom.test.tsx 正典换壳）：AuthProvider +
// MemoryRouter 挂载壳；数据面走密封 axios adapter（refdataI18n.dom.test.tsx
// 正典 mock 形状，i18n 工程设施测试不连真链路）。
// 本测试钉住：testCategory/receivedBy 经 pickI18n 按 locale 取孪生值。
// 工程设施测试，不挂业务 fn ID。
import { describe, expect, beforeEach, afterEach, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { AuthProvider, __testSetState, __testReset } from "@/state/auth-context";
import type { AuthState } from "@/api/contracts";
import { FlowStagePage } from "@/features/flow-pipeline/FlowStagePage";
import { DEFAULT_LOCALE, setLocale } from "@/i18n";

const ANON: AuthState = { kind: "anonymous", value: { kind: "anonymous" } };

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
  __testReset();
  __testSetState(ANON);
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
        `flowColumnsI18n.dom.test: unrouted ${method.toUpperCase()} ${url}`,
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
  __testReset();
  vi.restoreAllMocks();
  axios.defaults.adapter = originalAdapter;
  setLocale(DEFAULT_LOCALE);
});

const receiptRow = {
  id: "rc-i18n-1",
  contractId: "c-1",
  categoryCode: "RN01",
  commissionCode: "WS-2026-F0001",
  commissionDate: "2026-07-21",
  testCategory: "见证取样",
  testCategoryI18n: { en: "Witness sampling" },
  receivedBy: "收样员甲",
  receivedByI18n: { en: "Receiver A" },
  flowStatus: "receiving" as const,
};

function installFlowRoutes() {
  routes = [
    {
      method: "get",
      pattern: /\/api\/receipts$/,
      body: { items: [receiptRow], page: 1, pageSize: 10, total: 1 },
    },
    { method: "get", pattern: /\/api\/report-names$/, body: { items: [], total: 0 } },
    { method: "get", pattern: /\/api\/contracts$/, body: { items: [], total: 0 } },
  ];
}

function renderPage() {
  return render(
    <AuthProvider>
      <MemoryRouter>
        <FlowStagePage
          title="接样管理"
          stage="receiving"
          submitLabel="提交"
          dataFn="M03.F01.I01"
          filterDataFn="M03.F01.I06"
          viewDataFn="M03.F09.I01"
          actionDataFn="M03.F01.I02"
        />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe("FlowStagePage 列表孪生列接线（refdata-i18n en 残留收口③）", () => {
  it("locale=en：Test Category / Received By 渲染英文孪生，zh 基列不出现", async () => {
    installFlowRoutes();
    setLocale("en");
    const { container } = renderPage();

    await waitFor(
      () => {
        expect(container.querySelector("tbody tr")).not.toBeNull();
      },
      { timeout: 5000 },
    );
    expect(screen.getByText("Witness sampling")).toBeTruthy();
    expect(screen.getByText("Receiver A")).toBeTruthy();
    expect(screen.queryByText("见证取样")).toBeNull();
    expect(screen.queryByText("收样员甲")).toBeNull();
  });

  it("zh-CN：基列直出（孪生无 zh-CN 键天然回落）", async () => {
    installFlowRoutes();
    const { container } = renderPage();

    await waitFor(
      () => {
        expect(container.querySelector("tbody tr")).not.toBeNull();
      },
      { timeout: 5000 },
    );
    expect(screen.getByText("见证取样")).toBeTruthy();
    expect(screen.getByText("收样员甲")).toBeTruthy();
    expect(screen.queryByText("Witness sampling")).toBeNull();
    expect(screen.queryByText("Receiver A")).toBeNull();
  });
});
