// refdata-i18n en 残留收口②（镜像 nextjs a088eee 面②）：合同列表业务孪生列
// 接线 dom 测试（react 仓）。五语 tour 截图实付（2026-12-30）：contracts 页
// projectName/clientUnit/witness 裸基列渲染（DB project_name_i18n/client_unit_i18n/
// witness_i18n 已有 en 数据）。
// react 结构差异：页面组件=ContractsList（feature 层，page 只是包装）；DTO=
// orval 生成物已带孪生字段（无 nextjs 的本地类型补字段面）。
// 本测试钉住：三列均经 pickI18n 按 locale 取孪生值，缺键回退基列。
// mock 方式照 refdataI18n.dom.test.tsx 正典：密封 axios adapter。工程设施测试，
// 不挂业务 fn ID。findBy* 显式传 { timeout }（正典纪律）。
import { describe, expect, beforeEach, afterEach, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { ContractsList } from "@/features/contracts/ContractsList";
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
        `contractsI18nCells.dom.test: unrouted ${method.toUpperCase()} ${url}`,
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

const contractRow = {
  id: "c-i18n-1",
  contractCode: "HT-2026-001",
  clientUnit: "委托单位甲",
  clientUnitI18n: { en: "Client Unit A" },
  projectName: "工程项目甲",
  projectNameI18n: { en: "Project A" },
  constructionUnit: "施工单位甲",
  witnessUnit: "见证单位甲",
  witness: "见证人甲",
  witnessI18n: { en: "Witness A" },
  status: "active" as const,
  entrustedDate: "2026-01-01",
};

function installContractRoute() {
  routes = [
    {
      method: "get",
      pattern: /\/api\/contracts$/,
      body: { items: [contractRow], page: 1, pageSize: 50, total: 1 },
    },
  ];
}

describe("合同列表孪生列接线（refdata-i18n en 残留收口②）", () => {
  it("locale=en：projectName/clientUnit/witness 三列渲染英文孪生，zh 基列不出现", async () => {
    installContractRoute();
    setLocale("en");
    render(<ContractsList />);

    expect(
      await screen.findByText("Project A", undefined, { timeout: 5000 }),
    ).toBeTruthy();
    expect(screen.getByText("Client Unit A")).toBeTruthy();
    expect(screen.getByText("Witness A")).toBeTruthy();
    expect(screen.queryByText("工程项目甲")).toBeNull();
    expect(screen.queryByText("委托单位甲")).toBeNull();
    expect(screen.queryByText("见证人甲")).toBeNull();
  });

  it("zh-CN：基列直出（孪生无 zh-CN 键天然回落）", async () => {
    installContractRoute();
    render(<ContractsList />);

    expect(
      await screen.findByText("工程项目甲", undefined, { timeout: 5000 }),
    ).toBeTruthy();
    expect(screen.getByText("委托单位甲")).toBeTruthy();
    expect(screen.getByText("见证人甲")).toBeTruthy();
    expect(screen.queryByText("Project A")).toBeNull();
    expect(screen.queryByText("Client Unit A")).toBeNull();
  });
});
