// 双栏 EntryModal 工作台 3+3 锚点/行为镜像 —— 照搬 nextjs 同名文件
// tests/features/data-entry/DataEntryActions.dom.test.tsx 用例清单与断言值
//（2026-12-04 数据录入整页对齐批 Task 3）。
//
// 传输层 stub 适配（calcReproduction/dataEntryPageServerEval 同款纪律）：
//   nextjs 侧 msw server 管不到 react 的 axios 通道 → axios.defaults.adapter
//   整体替换 + afterEach 还原。本文件**不 installRealChain、不混真链路用例**
//   ——九端点装载 + report-name-interfaces 源 + 写面（PUT 接样单/DELETE 样品）
//   全部按 URL 路由到 fabricated 响应，零库写、与种子漂移解耦。
//
// 注意：测试标题不带 M/F/I 字面（fnReporter 正则会误吸作 functional coverage）。
import { describe, expect, beforeEach, afterEach, it } from "vitest";
import { render, screen, waitFor, cleanup, fireEvent } from "@testing-library/react";
import axios from "axios";
import { AxiosError } from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { fnTest } from "../../fn";
import { EntryModal } from "@/features/data-entry/DataEntryPage";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";
import type { Sample } from "@/api/endpoints/model/sample";
import { DEFAULT_LOCALE, setLocale } from "@/i18n";

const MOCK_RECEIPT: SampleReceipt = {
  id: "r-test",
  tenantId: "TENANT-001",
  commissionCode: "C-2026-001",
  commissionDate: "2026-07-01",
  categoryCode: "steel",
  contractId: "c1",
  testCategory: "钢筋",
  receivedBy: "张三",
  sampleSource: "client",
  flowStatus: "data_entry",
  flowHistory: [],
  createdAt: "",
  updatedAt: "",
};

const MOCK_SAMPLE: Sample = {
  id: "s1",
  tenantId: "TENANT-001",
  receiptId: "r-test",
  sampleCode: "S-001",
  sampleName: "钢筋样品",
  brand: "HRB400",
  model: "Φ22",
  grade: "一级",
  ext: {},
  createdAt: "",
  updatedAt: "",
};

// —— axios adapter 按 URL+method 路由（后注册者优先，测试可覆写默认路由）——
interface Route {
  method: string;
  pattern: RegExp;
  body: unknown | ((cfg: InternalAxiosRequestConfig) => unknown);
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
  routes = [
    // 九端点装载 + report-name-interfaces 源（useReportNameInterfaces）默认空集。
    // 注意 /api/param-interfaces/links、/api/report-name-interfaces/links、
    // /api/inspection/links/standard-parameter 必须排在各自父路径前面。
    {
      method: "get",
      pattern: /\/api\/report-name-interfaces\/links$/,
      body: { items: [] },
    },
    { method: "get", pattern: /\/api\/report-name-interfaces$/, body: { items: [] } },
    {
      method: "get",
      pattern: /\/api\/inspection\/links\/standard-parameter$/,
      body: { items: [] },
    },
    { method: "get", pattern: /\/api\/inspection\/standards$/, body: { items: [] } },
    { method: "get", pattern: /\/api\/inspection\/parameters$/, body: { items: [] } },
    { method: "get", pattern: /\/api\/param-interfaces\/links$/, body: { items: [] } },
    { method: "get", pattern: /\/api\/param-interfaces$/, body: { items: [] } },
    { method: "get", pattern: /\/api\/test-records$/, body: { items: [], total: 0 } },
    {
      method: "get",
      pattern: /\/api\/samples$/,
      body: { items: [MOCK_SAMPLE], total: 1 },
    },
    // calculation-methods / technical-requirements list 契约是裸数组（orval
    // customFetch<T[]>），不能 stub 成 {items} 信封——EntryModal 按裸数组消费。
    { method: "get", pattern: /\/api\/calculation-methods$/, body: [] },
    { method: "get", pattern: /\/api\/technical-requirements$/, body: [] },
  ];
  axios.defaults.adapter = ((config: InternalAxiosRequestConfig) => {
    const url = String(config.url ?? "");
    const method = String(config.method ?? "").toLowerCase();
    for (let i = routes.length - 1; i >= 0; i -= 1) {
      const r = routes[i]!;
      if (r.method === method && r.pattern.test(url)) {
        const body = typeof r.body === "function" ? r.body(config) : r.body;
        return Promise.resolve(okResp(structuredClone(body)));
      }
    }
    // 未路由到的请求一律显式炸出（禁静默 404/真链路穿透——本文件是密封面）
    return Promise.reject(
      new AxiosError(
        `dataEntryActions.dom.test: unrouted ${method.toUpperCase()} ${url}`,
        AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        { status: 404, data: {}, headers: {} } as unknown as AxiosResponse,
      ),
    );
  }) as unknown as typeof axios.defaults.adapter;
});

afterEach(() => {
  axios.defaults.adapter = originalAdapter;
  cleanup();
});

describe("EntryModal 数据录入工作台锚点（统一保存/样品删除/刷新/拖拽）", () => {
  fnTest(
    ["M03.F03.I02"],
    "footer「保存」按钮挂统一保存锚点 + 点击触发接样单 PUT（检测信息面板落库探针）",
    async () => {
      let putCalled = false;
      routes.push({
        method: "put",
        pattern: /\/api\/receipts\/r-test$/,
        body: () => {
          putCalled = true;
          return MOCK_RECEIPT;
        },
      });
      const { container } = render(
        <EntryModal receipt={MOCK_RECEIPT} onClose={() => {}} />,
      );
      // 强就绪信号：左栏样品卡渲染出样品编号（加载门已过）
      await waitFor(() => expect(screen.getAllByText("S-001").length).toBeGreaterThan(0));
      expect(container.querySelector('[data-fn="M03.F03.I02"]')).not.toBeNull();
      const saveBtn = container.querySelector(
        '[data-fn="M03.F03.I02"]',
      ) as HTMLButtonElement;
      fireEvent.click(saveBtn);
      await waitFor(() => expect(putCalled).toBe(true));
    },
  );

  fnTest(
    ["M03.F03.I10"],
    "侧栏样品卡右上角「×」按钮挂删除锚点 + 点击弹 ConfirmModal",
    async () => {
      const { container } = render(
        <EntryModal receipt={MOCK_RECEIPT} onClose={() => {}} />,
      );
      await waitFor(() => expect(screen.getAllByText("S-001").length).toBeGreaterThan(0));
      expect(container.querySelector('[data-fn="M03.F03.I10"]')).not.toBeNull();
      const delBtn = container.querySelector(
        '[data-fn="M03.F03.I10"]',
      ) as HTMLButtonElement;
      fireEvent.click(delBtn);
      // ConfirmModal 弹出，含「删除」确认按钮
      await waitFor(() => expect(screen.getByText(/删除样品 —/)).toBeInTheDocument());
      // 级联条数文案钉位（组件实际文案：records 按样品过滤计数进 message）
      expect(screen.getByText(/级联删除 \d+ 条/)).toBeInTheDocument();
    },
  );

  fnTest(
    ["M03.F03.I02"],
    "样品卡上方显示 判定依据/检测参数，不显示检测依据与复验方式（2026-11-11 用户裁定，复验方式同日追加裁掉）",
    async () => {
      // 2026-11-11 用户裁定：数据录入工作台当前样品行之前补接样单依据信息；
      // 检测依据不出现在录入面（留在接样单详情页）；复验方式同样不显示
      //（追加裁定——详情页已可查）。
      routes.push(
        {
          method: "get",
          pattern: /\/api\/inspection\/parameters$/,
          body: {
            items: [
              { code: "IP-0086", name: "屈服强度" },
              { code: "IP-0087", name: "抗拉强度" },
            ],
            total: 2,
          },
        },
        {
          method: "get",
          pattern: /\/api\/inspection\/standards$/,
          body: {
            items: [
              { code: "GB 1499.2-2024", name: "钢筋混凝土用钢 第2部分" },
              { code: "GB/T 228.1-2021", name: "金属材料 拉伸试验 第1部分" },
              { code: "GB/T 232-2010", name: "金属材料 弯曲试验方法" },
            ],
          },
        },
      );
      const RECEIPT_FULL: SampleReceipt = {
        ...MOCK_RECEIPT,
        judgmentBasis: ["GB 1499.2-2024"],
        testingBasis: ["GB/T 228.1-2021", "GB/T 232-2010"],
        testParameters: ["IP-0086", "IP-0087"],
        retestMode: "double",
      };
      const { container } = render(
        <EntryModal receipt={RECEIPT_FULL} onClose={() => {}} />,
      );
      await waitFor(() => expect(screen.getAllByText("S-001").length).toBeGreaterThan(0));
      const text = container.textContent ?? "";
      expect(text).toContain("判定依据：GB 1499.2-2024 钢筋混凝土用钢 第2部分");
      expect(text).not.toContain("检测依据：");
      expect(text).toContain("检测参数：屈服强度、抗拉强度");
      expect(text).not.toContain("复验方式：");
    },
  );

  fnTest(
    ["M03.F03.I03"],
    "技术要求候选按 标准/牌号/等级/规格/型号 过滤（行未设置牌号/等级/规格/型号=通配）",
    async () => {
      // 2026-11-11 用户裁定：屈服强度等卡的标准要求下拉不再全量平铺——
      // 标准按记录已选依据（无记录时回退该参数唯一挂链依据），牌号/等级/规格/型号
      // 与样品一致才保留；技术要求行四项任一未设置 = 通配不过滤。
      const SAMPLE_TYPED: Sample = {
        ...MOCK_SAMPLE,
        brand: "HRB400",
        grade: "一级",
        specification: "Φ25",
        model: "",
      };
      routes.push(
        {
          method: "get",
          pattern: /\/api\/samples$/,
          body: { items: [SAMPLE_TYPED], total: 1 },
        },
        // 只出一个参数卡（IP-0086 屈服强度），走无界面 schema 的通用采集卡回退
        {
          method: "get",
          pattern: /\/api\/inspection\/parameters$/,
          body: { items: [{ code: "IP-0086", name: "屈服强度" }], total: 1 },
        },
        {
          method: "get",
          pattern: /\/api\/inspection\/links\/standard-parameter$/,
          body: {
            items: [
              {
                inspectionParameterCode: "IP-0086",
                inspectionStandardCode: "GB 1499.2-2024",
              },
            ],
            total: 1,
          },
        },
        {
          method: "get",
          pattern: /\/api\/technical-requirements$/,
          body: [
            {
              id: "tr-a",
              inspectionObjectCode: "OBJ-SP02-P1",
              inspectionParameterCode: "IP-0086",
              judgmentStandardCode: "GB 1499.2-2024",
              brand: "HRB400",
              grade: "一级",
              spec: "Φ22",
              comparison: "≥",
              minValue: 400,
              verificationStatus: "verified",
            },
            {
              id: "tr-b",
              inspectionObjectCode: "OBJ-SP02-P1",
              inspectionParameterCode: "IP-0086",
              judgmentStandardCode: "GB 1499.2-2024",
              comparison: "≥",
              minValue: 400,
              verificationStatus: "verified",
            },
            {
              id: "tr-c",
              inspectionObjectCode: "OBJ-SP02-P1",
              inspectionParameterCode: "IP-0086",
              judgmentStandardCode: "GB 1499.2-2024",
              brand: "HRB600",
              comparison: "≥",
              minValue: 600,
              verificationStatus: "verified",
            },
            {
              id: "tr-d",
              inspectionObjectCode: "OBJ-SP02-P1",
              inspectionParameterCode: "IP-0086",
              judgmentStandardCode: "GB 1499.1-2024",
              comparison: "≥",
              minValue: 300,
              verificationStatus: "verified",
            },
          ],
        },
      );
      render(<EntryModal receipt={MOCK_RECEIPT} onClose={() => {}} />);
      await waitFor(() => expect(screen.getAllByText("S-001").length).toBeGreaterThan(0));
      const sel = (await screen.findByLabelText("技术要求")) as HTMLSelectElement;
      await waitFor(() => expect(sel.options.length).toBeGreaterThan(1));
      const texts = Array.from(sel.options).map((o) => o.textContent);
      // 只剩通配行 tr-b（标准=唯一挂链依据；Φ22 规格行 / HRB600 牌号行 / GB 1499.1 依据行全滤掉）
      expect(texts).toEqual(["—", "≥ 400"]);
    },
  );

  fnTest(
    ["M03.F03.I06"],
    "header 刷新按钮（图标）挂刷新锚点 + 点击重拉工作区数据",
    async () => {
      // 刷新按钮 = 重跑 load() 九端点周期（2026-11-24 用户需求 WS-2026-F0003）；
      // 以 samples 拉取次数为探针断言「点了真的重拉」。
      let sampleFetches = 0;
      routes.push({
        method: "get",
        pattern: /\/api\/samples$/,
        body: () => {
          sampleFetches += 1;
          return { items: [MOCK_SAMPLE], total: 1 };
        },
      });
      const { container } = render(
        <EntryModal receipt={MOCK_RECEIPT} onClose={() => {}} />,
      );
      await waitFor(() => expect(sampleFetches).toBe(1));
      const refreshBtn = container.querySelector(
        '[data-fn="M03.F03.I06"]',
      ) as HTMLButtonElement | null;
      expect(refreshBtn, "header 须有刷新锚点触发元素").not.toBeNull();
      expect(refreshBtn!.getAttribute("aria-label")).toBe("刷新数据");
      fireEvent.click(refreshBtn!);
      await waitFor(() => expect(sampleFetches).toBeGreaterThanOrEqual(2));
    },
  );

  fnTest(
    ["M03.F03.I06"],
    "标题栏可拖拽（点住移动，2026-11-27 用户需求：录入检测结果弹窗补拖动）",
    async () => {
      const { container } = render(
        <EntryModal receipt={MOCK_RECEIPT} onClose={() => {}} />,
      );
      await waitFor(() => expect(screen.getAllByText("S-001").length).toBeGreaterThan(0));
      const header = screen.getByRole("heading", {
        name: /录入检测结果/,
      }).parentElement as HTMLElement;
      const panel = header.parentElement as HTMLElement;
      // 初始无拖拽位移
      expect(panel.style.transform).toBe("");
      fireEvent.pointerDown(header, { clientX: 100, clientY: 100, button: 0 });
      fireEvent.pointerMove(window, { clientX: 140, clientY: 130 });
      fireEvent.pointerUp(window, { clientX: 140, clientY: 130 });
      expect(panel.style.transform).toContain("translate(40px");
      expect(panel.style.transform).toContain("30px");
      expect(container).toBeTruthy();
    },
  );

  fnTest(
    ["M03.F03.I01"],
    "双样品 dirty 缓冲按样品隔离：样品甲在途值不随他样品统一保存串台落库",
    async () => {
      // 用户已批补测试路线（2026-12-05）：saveAll 的脏判定只算当前 selectedId
      // 联合键——样品甲（s1）录在途值后切样品乙（s2）保存，写面请求体必须
      // 只含 s2 的记录、不含 s1 在途值（跨样品串台零容忍钉位）。adapter
      // 密封面零库写（本文件既有 stub 形状）。
      const SAMPLE_A = { ...MOCK_SAMPLE }; // s1 / S-001
      const SAMPLE_B = { ...MOCK_SAMPLE, id: "s2", sampleCode: "S-002" };
      const postBodies: Record<string, unknown>[] = [];
      routes.push(
        {
          method: "get",
          pattern: /\/api\/samples$/,
          body: { items: [SAMPLE_A, SAMPLE_B], total: 2 },
        },
        {
          method: "get",
          pattern: /\/api\/inspection\/parameters$/,
          body: { items: [{ code: "IP-0086", name: "屈服强度", unit: "MPa" }], total: 1 },
        },
        {
          method: "put",
          pattern: /\/api\/receipts\/r-test$/,
          body: () => MOCK_RECEIPT,
        },
        {
          method: "post",
          pattern: /\/api\/test-records$/,
          body: (cfg: InternalAxiosRequestConfig) => {
            postBodies.push(JSON.parse(String(cfg.data)) as Record<string, unknown>);
            return { id: "TR-X-1", verdict: "", ext: {} };
          },
        },
      );
      render(<EntryModal receipt={MOCK_RECEIPT} onClose={() => {}} />);
      await waitFor(() => expect(screen.getAllByText("S-001").length).toBeGreaterThan(0));
      // 装载默认选中首样品 S-001：样品甲录在途值（通用采集卡「录入检测结果」输入）
      const inputA = await screen.findByPlaceholderText("录入检测结果");
      fireEvent.change(inputA, { target: { value: "350" } });
      // 切样品乙：左栏卡文本「S-002」与「当前样品」信息条重复——取卡内者点击
      const cardB = screen
        .getAllByText("S-002")
        .map((el) => el.closest("button"))
        .find(Boolean) as HTMLElement;
      fireEvent.click(cardB);
      // 输入面不残留样品甲在途值（受控值读当前样品记录，记录集为空）
      const inputB = screen.getByPlaceholderText("录入检测结果");
      expect((inputB as HTMLInputElement).value).toBe("");
      fireEvent.change(inputB, { target: { value: "420" } });
      // 统一保存：写面请求体只含当前样品乙
      fireEvent.click(screen.getByRole("button", { name: "保存" }));
      await waitFor(() => expect(postBodies.length).toBeGreaterThan(0));
      expect(postBodies.every((b) => b.sampleId === "s2")).toBe(true);
      expect(postBodies.some((b) => b.sampleId === "s1")).toBe(false);
      expect(postBodies.every((b) => b.result === "420")).toBe(true);
      expect(JSON.stringify(postBodies)).not.toContain("350");
    },
  );
});

// —— refdata-i18n en 残留收口收尾（bdf5216 镜像批补笔）：「当前样品」信息条
// 孪生接线 sweep 补钉。信息条=展示面（样品名称/规格/厂家/部位/代表数量/
// 样品数量/供销），经 pickI18n 按 locale 取孪生值；remark 无孪生字段不接。
// 工程设施测试不挂 fn ID；密封 adapter 承接本文件全局 beforeEach。 ——
describe("EntryModal 当前样品信息条孪生接线（bdf5216 镜像批补笔）", () => {
  const SAMPLE_I18N: Sample = {
    ...MOCK_SAMPLE,
    sampleName: "钢筋样品",
    sampleNameI18n: { en: "Steel sample A" },
    specification: "规格甲",
    specificationI18n: { en: "Spec A" },
    manufacturer: "厂家甲",
    manufacturerI18n: { en: "Maker A" },
    structuralPart: "部位甲",
    structuralPartI18n: { en: "Part A" },
    representQuantity: "100",
    representQuantityI18n: { en: "Rep 100 t" },
    sampleQuantity: "3组",
    sampleQuantityI18n: { en: "3 groups" },
    supplyUnit: "供销甲",
    supplyUnitI18n: { en: "Supplier A" },
  };

  afterEach(() => {
    setLocale(DEFAULT_LOCALE);
  });

  it("locale=en：当前样品信息条渲染英文孪生，zh 基列不出现", async () => {
    setLocale("en");
    routes.push({
      method: "get",
      pattern: /\/api\/samples$/,
      body: { items: [SAMPLE_I18N], total: 1 },
    });
    const { container } = render(
      <EntryModal receipt={MOCK_RECEIPT} onClose={() => {}} />,
    );
    await waitFor(() => expect(screen.getAllByText("S-001").length).toBeGreaterThan(0));
    const text = container.textContent ?? "";
    expect(text).toContain("当前样品：");
    for (const en of [
      "Steel sample A",
      "Spec A",
      "Maker A",
      "Part A",
      "Rep 100 t",
      "3 groups",
      "Supplier A",
    ]) {
      expect(text, `en 孪生缺失: ${en}`).toContain(en);
    }
    for (const zh of ["钢筋样品", "规格甲", "厂家甲", "部位甲", "供销甲"]) {
      expect(text, `zh 基列不应出现: ${zh}`).not.toContain(zh);
    }
  });

  it("zh-CN：基列直出（孪生无 zh-CN 键天然回落）", async () => {
    routes.push({
      method: "get",
      pattern: /\/api\/samples$/,
      body: { items: [SAMPLE_I18N], total: 1 },
    });
    const { container } = render(
      <EntryModal receipt={MOCK_RECEIPT} onClose={() => {}} />,
    );
    await waitFor(() => expect(screen.getAllByText("S-001").length).toBeGreaterThan(0));
    const text = container.textContent ?? "";
    for (const zh of ["钢筋样品", "规格甲", "厂家甲", "部位甲", "100", "3组", "供销甲"]) {
      expect(text, `zh 基列缺失: ${zh}`).toContain(zh);
    }
    expect(text).not.toContain("Steel sample A");
    expect(text).not.toContain("Spec A");
  });
});
