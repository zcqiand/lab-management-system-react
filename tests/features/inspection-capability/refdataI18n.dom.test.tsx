// refdata-i18n Task 9 Step 3：参考数据域 pickI18n 展示接线 dom 测试（react 仓）。
// 密封 axios adapter（镜像 dataEntryActions.dom.test.tsx 正典：未路由请求显式炸出，
// 禁静默 404/真链路穿透）+ mock 行带 nameI18n/remarkI18n（一行有 en、一行缺 en 键）
// + locale 切换断言：zh-CN 基列直出 → setLocale("en") 即变（en 命中行渲染英文、
// 缺 en 键行回退中文基列，不跨语言回退）。
// 双域覆盖：specialties（InspectionCapabilityList）+ brands（CategoryDictList）。
// 纪律：所有 findBy* 显式传 { timeout } —— RTL 全局 asyncUtilTimeout=20s 大于
// vitest it 级 10s，不传会被 vitest 先杀（指纹：timeout 消息掩盖真失败原因）。
// 工程设施测试，不挂业务 fn ID（refdata-i18n 是展示层设施，非新业务功能；
// nextjs Task 5 specialtiesI18n.dom.test.tsx 同款裁定）。
import { describe, expect, beforeEach, afterEach, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { InspectionCapabilityList } from "@/features/inspection-capability/InspectionCapabilityList";
import { CategoryDictList } from "@/features/dicts/CategoryDictList";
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
        `refdataI18n.dom.test: unrouted ${method.toUpperCase()} ${url}`,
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

// SP01：基行有 en 孪生；SP99：i18n 只有 ja（缺 en 键 → 回退中文基列）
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
      nameI18n: { ja: "未翻訳専攻" },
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

const MOCK_BRANDS = {
  items: [
    {
      code: "BR-01",
      name: "海螺",
      nameI18n: { en: "Conch" },
      remark: "水泥品牌",
      remarkI18n: { en: "Cement brand" },
      inspection_object_code: "OBJ-SP01-P2",
      sortOrder: 1,
    },
    {
      code: "BR-99",
      name: "未灌译文牌号",
      nameI18n: { ja: "未翻訳銘柄" },
      remark: "",
      inspection_object_code: "OBJ-SP01-P2",
      sortOrder: 2,
    },
  ],
  page: 1,
  pageSize: 2,
  total: 2,
};

const EMPTY_PAGE = { items: [], page: 1, pageSize: 0, total: 0 };

// 左树默认选中第一个 object 才会触发品牌列表 fetchList（selectedCode=null 早退）
const MOCK_OBJECTS = {
  items: [{ code: "OBJ-P2", name: "水泥及胶凝材料", enabled: true, sortOrder: 1 }],
  page: 1,
  pageSize: 1,
  total: 1,
};

describe("specialties 页 nameI18n 展示接线（refdata-i18n Task 9）", () => {
  it("zh-CN 基列直出 → setLocale(en) 即变：有 en 孪生渲染英文，缺 en 键回退中文基列", async () => {
    routes = [
      {
        method: "get",
        pattern: /\/api\/inspection\/specialties$/,
        body: MOCK_SPECIALTIES,
      },
    ];
    render(<InspectionCapabilityList resource="specialties" />);

    // zh-CN：基列直出（nameI18n 无 zh-CN 键，天然回落）
    await screen.findByText("建筑材料及构配件", undefined, { timeout: 5000 });
    expect(screen.queryByText("Construction materials and components")).toBeNull();

    // locale 切换即变（useI18n 经 subscribeLocale 重渲）：en 命中行渲染英文、
    // 中文基列不出；缺 en 键行回退中文（不落 ja）
    setLocale("en");
    expect(
      await screen.findByText("Construction materials and components", undefined, {
        timeout: 5000,
      }),
    ).toBeTruthy();
    expect(screen.queryByText("建筑材料及构配件")).toBeNull();
    expect(screen.getByText("未灌译文专项")).toBeTruthy();
    expect(screen.queryByText("未翻訳専攻")).toBeNull();
  });
});

describe("brands 页 nameI18n/remarkI18n 展示接线（refdata-i18n Task 9）", () => {
  it("zh-CN 基列直出 → setLocale(en) 即变：name/remark 双列取 en 孪生，缺键回退基列", async () => {
    routes = [
      { method: "get", pattern: /\/api\/catalog\/brands$/, body: MOCK_BRANDS },
      { method: "get", pattern: /\/api\/inspection\/specialties$/, body: EMPTY_PAGE },
      { method: "get", pattern: /\/api\/inspection\/objects$/, body: MOCK_OBJECTS },
      {
        method: "get",
        pattern: /\/api\/inspection\/links\/specialty-object$/,
        body: EMPTY_PAGE,
      },
    ];
    render(<CategoryDictList endpoint="/brands" title="牌号维护" dataFn="M04.F09.I01" />);

    await screen.findByText("海螺", undefined, { timeout: 5000 });
    expect(screen.queryByText("Conch")).toBeNull();

    setLocale("en");
    expect(await screen.findByText("Conch", undefined, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText("Cement brand")).toBeTruthy();
    expect(screen.queryByText("海螺")).toBeNull();
    // 缺 en 键：回退中文基列（不跨语言落 ja）
    expect(screen.getByText("未灌译文牌号")).toBeTruthy();
  });
});
