// FlowStagePage 加载态翻转（REQ-2026-040 T4 镜像）——行为标准见
// output/lab-management-system-shared/docs/requirements/REQ-2026-040-loading-state.md
// §2/§3（nextjs tests/features/flow-pipeline/flowStageLoadingGating.dom.test.tsx
// 用例清单与断言值逐字镜像，2026-12-04 数据录入整页对齐批 Task 2）：
//  - 门控写 loading 真值（B6 保旧行为翻转）：三态过滤器切换（refetch）期间
//    数据区一律 PageLoading，旧行不可见；chrome（标题/过滤条/错误条）恒渲染；
//  - 规约 5：error 分支用既有错误条（role=alert），不停在加载态；
//  - T7 R3：「我提交的（可撤回）」子表按加载真值门控——pending 期间行内
//    加载中，空态不先渲染；落定后才渲染行。
//
// react 适配（对照 nextjs 原文件的换壳点，逐条）：
//   1. nextjs msw node server + delay("infinite")/error 模式 → react 仓 msw 已
//      全拆，改 vi.mock 三个 SDK 端点模块（receipts/report-names/contracts），
//      hold=永不落定的 pending promise、error=reject——断言值与门控行为不变；
//   2. nextjs useAuthStore.setState 直写用户 → react AuthProvider +
//      __testSetState 直写 authenticated 态（tenant-switcher.dom.test 同款）；
//      匿名用例同款直写 anonymous（hydrateAuth 见非 idle 早退不翻回）；
//   3. react-router jsdom 直用 MemoryRouter，nextjs 的 useRouter mock 不需要。
// 工程设施测试：不挂 fn ID（fn.ts 纪律，contractsLoadingGating 同款）。
// 网络全 mock（SDK 层 vi.mock），不连真后端——本文件不需要 DATABASE_URL。
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, cleanup, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { AxiosResponse } from "axios";
import type {
  FlowStatus,
  ReceiptsListReceipts200,
  ReceiptsListReceiptsParams,
} from "@/api/endpoints/model";
import { AuthProvider, __testSetState, __testReset } from "@/state/auth-context";
import type { AuthState } from "@/api/contracts";
import { FlowStagePage } from "@/features/flow-pipeline/FlowStagePage";

// 内存饥饿下 jsdom 启动可超 10s——nextjs 同款文件级放宽（本文件纯 mock，
// 不涉真链路延迟预算，仅保启动余量）
vi.setConfig({ testTimeout: 60_000 });

// SDK mock 状态仓 + 行厂 + 响应厂（vi.hoisted：factory 被提升到 import 之前
// 执行，凡 factory 体引用的运行时值都必须进这里，否则 TDZ ReferenceError）
const h = vi.hoisted(() => {
  type FetchMode = "ok" | "hold" | "error";
  const okRes = (body: ReceiptsListReceipts200) =>
    ({
      data: body,
      status: 200,
      statusText: "OK",
      headers: {},
      config: {},
    }) as AxiosResponse<ReceiptsListReceipts200>;
  const receiptRow = (id: string, code: string, flowStatus: FlowStatus) => ({
    id,
    commissionCode: code,
    commissionDate: "2026-11-01",
    categoryCode: "steel",
    contractId: "c-1",
    reportCode: `R-${code}`,
    testCategory: "钢筋",
    receivedBy: "张三",
    result: "pass" as const,
    flowStatus,
    // react 生成模型比 nextjs 多三个必填键（tenantId/sampleSource/flowHistory）
    // ——被测组件不读它们，假值仅过 L3 类型门（Task 1 报告同款处理）
    tenantId: "t-1",
    sampleSource: "现场",
    flowHistory: [],
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  });
  return {
    mode: { value: "ok" as FetchMode },
    // 子表查询挂起独立开关（主列表照常就绪）——可放行挂起
    //（永不落定 promise 不可中途放行，nextjs 同款）
    subGate: { hold: false, release: null as (() => void) | null },
    okRes,
    receiptRow,
  };
});

// 主列表/子表查询分流 mock（语义对齐 nextjs msw handler）：
//   lastSubmittedBy 在参 = 「我提交的（可撤回）」子表查询；否则主列表
//   （filter=submitted → r-sub，否则 r-notyet）
vi.mock("@/api/endpoints/receipts/receipts", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/api/endpoints/receipts/receipts")>();
  return {
    ...actual,
    receiptsListReceipts: vi.fn(
      (
        // react 适配：lastSubmittedBy 是 nextjs 后端 route 支持项、shared 契约
        // ReceiptsListReceiptsParams 尚未携带——组件侧以交集类型透传（非兜底），
        // mock 侧同形交集读取
        params?: ReceiptsListReceiptsParams & { lastSubmittedBy?: string },
      ): Promise<AxiosResponse<ReceiptsListReceipts200>> => {
        if (params?.lastSubmittedBy) {
          if (h.subGate.hold) {
            return new Promise<AxiosResponse<ReceiptsListReceipts200>>((resolve) => {
              h.subGate.release = () =>
                resolve(
                  h.okRes({
                    items: [h.receiptRow("r-wd", "RC-W-0001", "task_assignment")],
                    total: 1,
                    page: 1,
                    pageSize: 100,
                  }),
                );
            });
          }
          return Promise.resolve(
            h.okRes({
              items: [h.receiptRow("r-wd", "RC-W-0001", "task_assignment")],
              total: 1,
              page: 1,
              pageSize: 100,
            }),
          );
        }
        if (h.mode.value === "hold") {
          return new Promise(() => {
            // 永不落定（nextjs delay("infinite") 同语义）
          });
        }
        if (h.mode.value === "error") {
          return Promise.reject(new Error("boom"));
        }
        const items =
          params?.filter === "submitted"
            ? [h.receiptRow("r-sub", "RC-B-0002", "receiving")]
            : [h.receiptRow("r-notyet", "RC-A-0001", "receiving")];
        return Promise.resolve(
          h.okRes({ items, total: items.length, page: 1, pageSize: 10 }),
        );
      },
    ),
  };
});

vi.mock("@/api/endpoints/report-names/report-names", () => ({
  reportNamesListReportNames: vi.fn(async () =>
    h.okRes({ items: [], total: 0, page: 1, pageSize: 200 }),
  ),
}));

vi.mock("@/api/endpoints/contracts/contracts", () => ({
  contractsListContracts: vi.fn(async () =>
    h.okRes({ items: [], total: 0, page: 1, pageSize: 200 }),
  ),
}));

const ANON: AuthState = { kind: "anonymous", value: { kind: "anonymous" } };

function renderReceivingPage() {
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

beforeEach(() => {
  cleanup();
  h.mode.value = "ok";
  h.subGate.hold = false;
  h.subGate.release = null;
  __testReset();
  __testSetState(ANON);
});

afterEach(() => {
  cleanup();
  __testReset();
});

describe("FlowStagePage 加载态翻转（REQ-2026-040 T4，接样环节钉用例）", () => {
  it("三态过滤器切换 refetch 期间数据区 PageLoading 且旧行不可见，chrome 标题恒渲染；数据到才渲染", async () => {
    renderReceivingPage();
    await screen.findByText("RC-A-0001"); // 首载行已渲染（默认 filter=not_yet）
    expect(screen.queryByTestId("page-loading")).not.toBeInTheDocument();

    // 挂 pending 后切三态过滤器：数据区必须翻到加载态，旧行不可见（B6 已翻转）
    h.mode.value = "hold";
    fireEvent.change(screen.getByDisplayValue("未提交"), {
      target: { value: "submitted" },
    });
    await waitFor(() => {
      expect(screen.getByTestId("page-loading")).toBeInTheDocument();
    });
    expect(screen.getByText("接样管理")).toBeTruthy(); // chrome 恒渲染
    expect(screen.queryByText("RC-A-0001")).toBeNull(); // 旧行不可见

    // 放行 + 重挂载：数据到才渲染（submitted 过滤下行可见、加载态消失）
    h.mode.value = "ok";
    cleanup();
    renderReceivingPage();
    fireEvent.change(screen.getByDisplayValue("未提交"), {
      target: { value: "submitted" },
    });
    expect(await screen.findByText("RC-B-0002")).toBeTruthy();
    expect(screen.queryByTestId("page-loading")).not.toBeInTheDocument();
  });

  it("error 分支：列表加载失败错误条可见（role=alert），不停在加载态", async () => {
    h.mode.value = "error";
    renderReceivingPage();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });
    expect(screen.queryByTestId("page-loading")).not.toBeInTheDocument();
    expect(screen.queryByText("RC-A-0001")).toBeNull();
  });

  it("「我提交的（可撤回）」子表 pending 期间行内加载中；落定后才渲染行（T7 R3）", async () => {
    // 子表查询需要 operator（登录态）——直写 authenticated 态（react 适配点 2）
    const state: AuthState = {
      kind: "authenticated",
      value: {
        kind: "authenticated",
        user: { id: "u-1", username: "labadmin", displayName: "管理员" },
        tenant: { tenantId: "t-1", code: "ACME", name: "甲公司", roleIds: [] },
        permissions: [],
        tokenExpiresAt: Date.now() + 60_000,
      },
    };
    __testSetState(state);
    h.subGate.hold = true;
    renderReceivingPage();
    await screen.findByText("RC-A-0001"); // 主列表已渲染
    // 子表 pending：行内加载中（「加载中...」三点=行内指示 InlineLoading，
    // PageLoading 是「加载中…」单字符省略号+testid，不混淆）
    await waitFor(() => {
      expect(screen.getByText("加载中...")).toBeInTheDocument();
    });
    expect(screen.queryByText("暂无可撤回的单据")).toBeNull(); // 空态不先渲染
    expect(screen.queryByText("RC-W-0001")).toBeNull();

    // 放行同一挂起拉取：子表行渲染，加载指示消失
    h.subGate.hold = false;
    h.subGate.release?.();
    expect(await screen.findByText("RC-W-0001")).toBeTruthy();
    expect(screen.queryByText("加载中...")).not.toBeInTheDocument();
  });
});
