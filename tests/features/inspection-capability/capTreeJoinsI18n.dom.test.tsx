// refdata-i18n en 残留收口①（镜像 nextjs a088eee 面①）：能力页左树与筛选下拉
// i18n 接线 dom 测试（react 仓）。五语 tour 截图实付（2026-12-30）：objects/
// parameters 有 en 孪生的行在左树上仍渲染中文基列（treeGroups 派生处裸 s.name/
// o.name）+ 专项/项目筛选下拉 SelectItem 裸 s.name/o.name。
// react 结构差异：本仓无 nextjs 的 join 聚合列（nameByCode 映射）——契约实体
// 不带 junction 聚合列，该面 N/A；树派生 + 下拉 + 主表列为本仓收口面。
// 本测试钉住：树分组/叶名经 pickI18n 按 locale 取孪生值；缺键行回退基列不跨
// 语言。工程设施测试，不挂业务 fn ID。
// mock 方式照 refdataI18n.dom.test.tsx 正典：密封 axios adapter（未路由请求显式炸出）。
// 纪律：findBy* 显式传 { timeout }（全局 asyncUtilTimeout=20s 大于 vitest it 级 10s）。
import { describe, expect, beforeEach, afterEach, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { InspectionCapabilityList } from "@/features/inspection-capability/InspectionCapabilityList";
import { DEFAULT_LOCALE, setLocale } from "@/i18n";

// —— 密封 axios adapter：URL+method 路由（后注册者优先）——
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
        `capTreeJoinsI18n.dom.test: unrouted ${method.toUpperCase()} ${url}`,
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

// SP01：有 en 孪生；SP99：无 en 键（回退中文基列，不跨语言）
const MOCK_SPECIALTIES = {
  items: [
    {
      code: "SP01",
      name: "建筑材料及构配件",
      nameI18n: { en: "Construction materials and components" },
      officialNo: "一",
      isOfficial: true,
      enabled: true,
      sortOrder: 1,
    },
    {
      code: "SP99",
      name: "未灌译文专项",
      officialNo: "二",
      isOfficial: false,
      enabled: true,
      sortOrder: 2,
    },
  ],
  page: 1,
  pageSize: 2,
  total: 2,
};

// OB01：有 en 孪生且挂 SP01；OB99：无 en 键且无任何专项归属（parameters 页落
// 「未分类」兜底组，钉缺键回退）
const MOCK_OBJECTS = {
  items: [
    {
      code: "OB01",
      name: "水泥",
      nameI18n: { en: "Cement" },
      inspectionSpecialtyCode: "SP01",
      isOfficial: true,
      enabled: true,
      sortOrder: 1,
    },
    {
      code: "OB99",
      name: "未灌译文对象",
      isOfficial: false,
      enabled: true,
      sortOrder: 2,
    },
  ],
  page: 1,
  pageSize: 2,
  total: 2,
};

const MOCK_PARAMETERS = {
  items: [
    {
      code: "IP01",
      name: "颗粒级配",
      nameI18n: { en: "particle grading" },
      unit: "%",
      unitI18n: { en: "%" },
      sourceType: "official",
      sortOrder: 1,
    },
  ],
  page: 1,
  pageSize: 1,
  total: 1,
};

const EMPTY_PAGE = { items: [], page: 1, pageSize: 0, total: 0 };

function installCapRoutes() {
  routes = [
    {
      method: "get",
      pattern: /\/api\/inspection\/specialties$/,
      body: MOCK_SPECIALTIES,
    },
    { method: "get", pattern: /\/api\/inspection\/objects$/, body: MOCK_OBJECTS },
    {
      method: "get",
      pattern: /\/api\/inspection\/parameters$/,
      body: MOCK_PARAMETERS,
    },
    { method: "get", pattern: /\/api\/inspection\/standards$/, body: EMPTY_PAGE },
    {
      method: "get",
      pattern: /\/api\/inspection\/links\/specialty-object$/,
      body: {
        items: [{ inspectionSpecialtyCode: "SP01", inspectionObjectCode: "OB01" }],
        page: 1,
        pageSize: 1,
        total: 1,
      },
    },
    {
      method: "get",
      pattern: /\/api\/inspection\/links\/object-parameter$/,
      body: {
        items: [{ inspectionObjectCode: "OB01", inspectionParameterCode: "IP01" }],
        page: 1,
        pageSize: 1,
        total: 1,
      },
    },
    {
      method: "get",
      pattern: /\/api\/inspection\/links\/object-standard$/,
      body: EMPTY_PAGE,
    },
    {
      method: "get",
      pattern: /\/api\/inspection\/links\/standard-parameter$/,
      body: EMPTY_PAGE,
    },
  ];
}

describe("能力页左树 i18n 接线（refdata-i18n en 残留收口①，镜像 nextjs a088eee）", () => {
  it("objects 页 locale=en：左树专项分组名渲染英文孪生，zh 基列不出现", async () => {
    installCapRoutes();
    setLocale("en");
    render(<InspectionCapabilityList resource="objects" />);

    // 树分组名（en 孪生命中）——主表 OB01 行名同值不同位，用 findAll 容多元素
    expect(
      (
        await screen.findAllByText("Construction materials and components", undefined, {
          timeout: 5000,
        })
      ).length,
    ).toBeGreaterThan(0);
    expect(await screen.findByText("Cement", undefined, { timeout: 5000 })).toBeTruthy();
    // zh 基列不出现（树分组 + 主表均已接 pickI18n）
    expect(screen.queryByText("建筑材料及构配件")).toBeNull();
    expect(screen.queryByText("水泥")).toBeNull();
  });

  it("parameters 页 locale=en：左树叶名取 en 孪生，缺 en 键叶回退基列不跨语言", async () => {
    installCapRoutes();
    setLocale("en");
    render(<InspectionCapabilityList resource="parameters" />);

    // SP01 组下叶 OB01 → Cement；OB99 无归属落「未分类」组，缺 en 键回退基列
    expect(await screen.findByText("Cement", undefined, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText("未灌译文对象")).toBeTruthy();
    expect(screen.queryByText("水泥")).toBeNull();
    expect(
      screen.getAllByText("Construction materials and components").length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText("建筑材料及构配件")).toBeNull();
    // 不跨语言：SP99 无 en 键（本 fixture 未含 SP99 组成员，专项分组只查 zh 回退）
  });

  it("parameters 页 zh-CN：左树分组与叶基列直出（孪生无 zh-CN 键天然回落）", async () => {
    installCapRoutes();
    render(<InspectionCapabilityList resource="parameters" />);

    expect(
      await screen.findByText("建筑材料及构配件", undefined, { timeout: 5000 }),
    ).toBeTruthy();
    expect(screen.getByText("水泥")).toBeTruthy();
    expect(screen.getByText("颗粒级配")).toBeTruthy();
    expect(screen.queryByText("Cement")).toBeNull();
    expect(screen.queryByText("Construction materials and components")).toBeNull();
  });
});
