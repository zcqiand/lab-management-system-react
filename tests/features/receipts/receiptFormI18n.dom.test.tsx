// refdata-i18n en 残留收口收尾（bdf5216 镜像批补笔）：接样表单合同孪生展示面
// dom 测试（react 仓）。五语 tour 截图实付（2026-12-30）：ReceiptFormModal
// 合同下拉 option 与选中合同预览行裸基列渲染（正典 nextjs a088eee 同期漏点）。
// 本测试钉住：①所属合同下拉 option 工程名称；②选中合同预览行 6 字段
// （工程/委托/建设/监理/施工/见证单位）——均经 pickI18n 按 locale 取孪生值，
// 缺键回退基列；zh-CN 基线直出。表单输入预填值=数据面不在断言面。
// 同批顺带钉住弹窗内另三处字典展示面：报告名称下拉 option、判定/检测依据
// 标准复选框、检测参数复选框（含单位）。
// mock 方式照 refdataI18n.dom.test.tsx 正典：密封 axios adapter。工程设施测试，
// 不挂业务 fn ID。findBy* 显式传 { timeout }（正典纪律）。
import { describe, expect, beforeEach, afterEach, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { AuthProvider } from "@/state/auth-context";
import { ReceiptFormModal } from "@/features/receipts/ReceiptFormModal";
import type { Contract } from "@/api/endpoints/model";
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
        `receiptFormI18n.dom.test: unrouted ${method.toUpperCase()} ${url}`,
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

// 合同1：6 孪生字段有 en；合同2：全缺 en 键（回退基列不跨语言）
const contracts = [
  {
    id: "c-i18n-1",
    contractCode: "HT-2026-001",
    projectName: "工程甲",
    projectNameI18n: { en: "Project A" },
    clientUnit: "委托单位甲",
    clientUnitI18n: { en: "Client A" },
    buildingUnit: "建设单位甲",
    buildingUnitI18n: { en: "Building A" },
    supervisorUnit: "监理单位甲",
    supervisorUnitI18n: { en: "Supervisor A" },
    constructionUnit: "施工单位甲",
    constructionUnitI18n: { en: "Construction A" },
    witnessUnit: "见证单位甲",
    witnessUnitI18n: { en: "Witness Unit A" },
  },
  {
    id: "c-i18n-2",
    contractCode: "HT-2026-002",
    projectName: "未灌译文工程",
    clientUnit: "未灌译文委托",
  },
] as unknown as Contract[];

function installFormRoutes() {
  routes = [
    {
      method: "get",
      pattern: /\/api\/report-names\/links\/standard/,
      body: { items: [{ inspectionStandardCode: "GB-001" }] },
    },
    {
      method: "get",
      pattern: /\/api\/report-names\/links\/parameter/,
      body: { items: [{ inspectionParameterCode: "IP-001" }] },
    },
    {
      method: "get",
      pattern: /\/api\/report-names$/,
      body: {
        items: [
          {
            code: "RN-001",
            name: "混凝土抗压报告",
            nameI18n: { en: "Concrete report" },
          },
        ],
        total: 1,
      },
    },
    {
      method: "get",
      pattern: /\/api\/inspection\/standards$/,
      body: {
        items: [{ code: "GB-001", name: "标准甲", nameI18n: { en: "Standard A" } }],
        total: 1,
      },
    },
    {
      method: "get",
      pattern: /\/api\/inspection\/parameters$/,
      body: {
        items: [
          {
            code: "IP-001",
            name: "参数甲",
            unit: "兆帕",
            nameI18n: { en: "Parameter A" },
            unitI18n: { en: "MPa" },
          },
        ],
        total: 1,
      },
    },
    {
      method: "get",
      pattern: /\/api\/inspection\/links\/standard-parameter$/,
      body: { items: [] },
    },
  ];
}

function renderModal() {
  render(
    <AuthProvider>
      <ReceiptFormModal
        open
        mode="edit"
        initialValues={{
          contractId: "c-i18n-1",
          categoryCode: "RN-001",
          commissionCode: "WS-2026-RFM1",
        }}
        contracts={contracts}
        onSubmit={() => {}}
        onCancel={() => {}}
      />
    </AuthProvider>,
  );
}

describe("接样表单合同/字典孪生展示面接线（bdf5216 镜像批补笔）", () => {
  it("locale=en：合同下拉与预览行渲染英文孪生，zh 基列不出现；报告名称/标准/参数复选框同批", async () => {
    installFormRoutes();
    setLocale("en");
    renderModal();

    // 数据到达锚：报告名称下拉 option（三源落定后数据区才渲染）
    expect(
      await screen.findByRole("option", { name: /Concrete report/ }, { timeout: 5000 }),
    ).toBeTruthy();

    // ① 合同下拉 option：en 孪生命中、zh 基列不出现
    const opts = screen.getAllByRole("option");
    expect(opts.some((o) => (o.textContent ?? "").includes("Project A"))).toBe(true);
    expect(opts.some((o) => (o.textContent ?? "").includes("工程甲"))).toBe(false);
    // 缺 en 键合同：回退基列（不跨语言）
    expect(opts.some((o) => (o.textContent ?? "").includes("未灌译文工程"))).toBe(true);

    // ② 选中合同预览行 6 字段 en 孪生（option/预览 div 的直接文本子节点会被
    //    getNodeText 拼接成「标签：值」，按组合文本正则锚）
    for (const en of [
      /^工程名称：Project A$/,
      /^委托单位：Client A$/,
      /^建设单位：Building A$/,
      /^监理单位：Supervisor A$/,
      /^施工单位：Construction A$/,
      /^见证单位：Witness Unit A$/,
    ]) {
      expect(screen.getByText(en)).toBeTruthy();
    }
    // zh 基列不出现（有孪生的字段）
    for (const zh of [
      /^工程名称：工程甲$/,
      /^委托单位：委托单位甲$/,
      /^建设单位：建设单位甲$/,
      /^见证单位：见证单位甲$/,
    ]) {
      expect(screen.queryByText(zh)).toBeNull();
    }

    // 同批字典展示面：标准复选框 + 参数复选框（含单位）——span 文本子节点
    // 会被 getNodeText 拼接（"GB-001 标准甲"），用正则锚
    expect(screen.getAllByText(/Standard A/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/标准甲/)).toBeNull();
    expect(screen.getAllByText(/Parameter A/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/（MPa）/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/参数甲/)).toBeNull();
  });

  it("zh-CN：基列直出（孪生无 zh-CN 键天然回落）", async () => {
    installFormRoutes();
    renderModal();

    expect(
      await screen.findByRole("option", { name: /混凝土抗压报告/ }, { timeout: 5000 }),
    ).toBeTruthy();
    // 合同下拉 option：zh 基列直出（option 文本=code＋工程名组合）
    const opts = screen.getAllByRole("option");
    expect(opts.some((o) => (o.textContent ?? "").includes("工程甲"))).toBe(true);
    // 预览行：组合文本正则锚
    for (const zh of [
      /^工程名称：工程甲$/,
      /^委托单位：委托单位甲$/,
      /^建设单位：建设单位甲$/,
      /^见证单位：见证单位甲$/,
    ]) {
      expect(screen.getByText(zh)).toBeTruthy();
    }
    expect(screen.getAllByText(/标准甲/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/参数甲/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/（兆帕）/).length).toBeGreaterThan(0);
    for (const en of [/^工程名称：Project A$/, /^委托单位：Client A$/]) {
      expect(screen.queryByText(en)).toBeNull();
    }
  });
});
