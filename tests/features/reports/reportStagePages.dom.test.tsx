// reports 4 阶段页（M03.F05-F08）壳 smoke + flow 动作穿透——镜像 nextjs
// tests/features/reports/reportStagePages.dom.test.tsx 用例清单与断言值
//（2026-12-05 报告流程四页对齐批 Task 1；被测组件 = features/reports/ReportXxxPage
// 新包装，Task 2 落地）。
//
// 传输层 stub 适配（dataEntryActions.dom.test 同款纪律）：
//   nextjs 侧 msw installShapeAdapters（{results} 形状 + 完整流转语义）管不到
//   react 的 axios 通道 → axios.defaults.adapter 整体替换 + afterEach 还原。
//   本文件**不 installRealChain、不混真链路用例**——零库写、与种子漂移解耦
//   （nextjs 的固定行锚 RC-2024-0510-01 等 msw fixture 字面不照抄，用本文件
//   自有 fixture，逐字保留的是断言语义不是行号）。
//
// react 适配点（对照 nextjs 原文件，逐条）：
//   1. next/navigation useRouter（查看详情跳转）→ react-router-dom，MemoryRouter
//      包壳即可，无需 mock；
//   2. useAuthStore.setState → AuthProvider + __testSetState 直写 authenticated 态
//      （flowStageLoadingGating.dom.test 同款形状）；
//   3. msw server + installShapeAdapters → axios adapter 路由表（见上）；
//   4. act 端点形状：POST /api/receipts/{stage}/act，响应 FlowActionResult[] 裸数组
//      （react 生成函数原签名，unwrap .data 在 runFlow 消费侧）。
//
// 注意：测试标题不带 M/F/I 字面（fnReporter 正则会误吸作 functional coverage）。
import { describe, expect, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, fireEvent } from "@testing-library/react";
import axios from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { MemoryRouter } from "react-router-dom";
import { fnTest } from "../../fn";
import { AuthProvider, __testSetState, __testReset } from "@/state/auth-context";
import type { AuthState } from "@/api/contracts";
import { ReportReviewPage } from "@/features/reports/ReportReviewPage";
import { ReportApprovePage } from "@/features/reports/ReportApprovePage";
import { ReportIssuePage } from "@/features/reports/ReportIssuePage";
import { ReportArchivePage } from "@/features/reports/ReportArchivePage";
import type { SampleReceipt } from "@/api/endpoints/model/sampleReceipt";
import type { FlowStatus } from "@/api/endpoints/model";

// —— flow 阶段顺序（与 flow-stages.ts FLOW_STAGE_ORDER 对齐，submit 前进一格）——
const STAGE_ORDER: FlowStatus[] = [
  "receiving",
  "task_assignment",
  "data_entry",
  "review",
  "approval",
  "issuance",
  "archived",
  "completed",
];

// —— fixture：本文件自有单据（零库写；行字面不照抄 nextjs msw fixture）——
let fixtures: SampleReceipt[] = [];

function receipt(id: string, code: string, flowStatus: FlowStatus): SampleReceipt {
  return {
    id,
    tenantId: "TENANT-001",
    commissionCode: code,
    commissionDate: "2026-12-01",
    categoryCode: "steel",
    contractId: "c-1",
    testCategory: "委托检验",
    receivedBy: "实验员",
    sampleSource: "施工送检",
    flowStatus,
    flowHistory: [],
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  } as SampleReceipt;
}

/** act 端点路径 slug → FlowStatus（生成端点路径不是统一 {stage} 插值：
 *  task_assignment→assigning、approval→approve、data_entry→data-entry，
 *  见 receipts.ts act 函数族 / flow-stages.ts ACT_BY_STAGE）。 */
const SLUG_TO_STAGE: Record<string, FlowStatus> = {
  receiving: "receiving",
  assigning: "task_assignment",
  "data-entry": "data_entry",
  review: "review",
  approve: "approval",
  issuance: "issuance",
  archived: "archived",
};

/** stage-guard 版 act 适配：单据必须停在路径 stage 才动作（nextjs installShapeAdapters
 *  语义镜像）；submit 前进一格并记 lastSubmittedBy，return/withdraw 后退一格并清人。 */
function handleAct(cfg: InternalAxiosRequestConfig): unknown {
  const m = String(cfg.url).match(/\/api\/receipts\/([a-z-]+)\/act$/);
  const stage = (m?.[1] && SLUG_TO_STAGE[m[1]]) ?? "";
  const req = JSON.parse(String(cfg.data)) as {
    action: string;
    ids: string[];
    operator?: string;
  };
  const idx = STAGE_ORDER.indexOf(stage as FlowStatus);
  if (idx < 0) {
    throw new Error(`handleAct：未知 act slug ${m?.[1] ?? "?"}`);
  }
  return req.ids.map((id) => {
    const row = fixtures.find((r) => r.id === id);
    if (!row || row.flowStatus !== stage) {
      return { id, ok: false, message: `receipt ${id} not in stage ${stage}` };
    }
    if (req.action === "submit") {
      row.flowStatus = STAGE_ORDER[idx + 1]!;
      row.lastSubmittedBy = req.operator ?? null;
    } else {
      // return / withdraw：后退一格，清最近提交人
      row.flowStatus = STAGE_ORDER[idx - 1]!;
      row.lastSubmittedBy = null;
    }
    return { id, ok: true };
  });
}

/** 列表适配：按 flowStatus / lastSubmittedBy 过滤（fetchSubmitted 子表查询用）。
 *  注意：axios 自定义 adapter 下查询参数在 cfg.params（默认 adapter 的 buildURL
 *  序列化不发生在自定义通道），按 url query 解析会读到 null → 全量返回 →
 *  主列表与「我提交的」区块同显一行 → getByText 多元素假红（首航实锤）。 */
function handleList(cfg: InternalAxiosRequestConfig): unknown {
  const p = (cfg.params ?? {}) as Record<string, unknown>;
  const flowStatus = typeof p.flowStatus === "string" ? p.flowStatus : null;
  const lastSubmittedBy =
    typeof p.lastSubmittedBy === "string" ? p.lastSubmittedBy : null;
  let items = fixtures;
  if (flowStatus) items = items.filter((r) => r.flowStatus === flowStatus);
  if (lastSubmittedBy) {
    items = items.filter((r) => r.lastSubmittedBy === lastSubmittedBy);
  }
  return { items: items.map((r) => ({ ...r })), total: items.length };
}

const okResp = (body: unknown): AxiosResponse =>
  ({
    data: body,
    status: 200,
    statusText: "OK",
    headers: {},
    config: {} as InternalAxiosRequestConfig,
  }) as AxiosResponse;

const originalAdapter = axios.defaults.adapter;

function installAdapter(): void {
  axios.defaults.adapter = async (cfg) => {
    const url = String(cfg.url ?? "");
    const method = (cfg.method ?? "get").toLowerCase();
    if (method === "get" && /\/api\/receipts(\?|$)/.test(url)) {
      return okResp(handleList(cfg));
    }
    if (method === "post" && /\/api\/receipts\/[a-z-]+\/act$/.test(url)) {
      return okResp(handleAct(cfg));
    }
    throw new Error(`reportStagePages adapter 未覆盖的请求：${method} ${url}`);
  };
}

const AUTHED: AuthState = {
  kind: "authenticated",
  value: {
    kind: "authenticated",
    user: { id: "u-admin", username: "labadmin", displayName: "实验室管理员" },
    tenant: { tenantId: "t-1", code: "ACME", name: "甲公司", roleIds: [] },
    permissions: [],
    tokenExpiresAt: Date.now() + 60 * 60 * 1000,
  },
};

/** react 渲染壳（AuthProvider + MemoryRouter，react 适配点 1/2）。 */
function renderPage(node: React.ReactElement) {
  return render(
    <AuthProvider>
      <MemoryRouter>{node}</MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(() => {
  cleanup();
  __testReset();
  __testSetState(AUTHED);
  installAdapter();
  fixtures = [
    receipt("rc-pen-01", "RC-PEN-0101", "review"),
    receipt("rc-pen-02", "RC-PEN-0202", "data_entry"),
    receipt("rc-issue-01", "RC-ISSUE-01", "issuance"),
  ];
});

afterEach(() => {
  cleanup();
  axios.defaults.adapter = originalAdapter;
  __testReset();
});

describe("reports 4 阶段页（报告审核/批准/发放/归档）", () => {
  fnTest(
    ["M03.F05.I01"],
    "审核页壳 smoke：渲染标题「报告审核」不炸",
    async () => {
      renderPage(<ReportReviewPage />);
      await waitFor(() => {
        expect(screen.getByText("报告审核")).toBeTruthy();
      });
      // 批R53-UI（2026-12-01 用户反馈「小字显得多余」）：副标题撤除，断言零残留
      expect(screen.queryByText(/审核通过后进入报告批准/)).toBeNull();
    },
  );

  fnTest(
    ["M03.F06.I01"],
    "批准页壳 smoke：渲染标题「报告批准」不炸",
    async () => {
      renderPage(<ReportApprovePage />);
      await waitFor(() => {
        expect(screen.getByText("报告批准")).toBeTruthy();
      });
      // 批R53-UI：副标题撤除，断言零残留
      expect(screen.queryByText(/批准后进入报告发放/)).toBeNull();
    },
  );

  fnTest(
    ["M03.F07.I01"],
    "发放页壳 smoke：渲染标题「报告发放」+ 发放环节行渲染",
    async () => {
      renderPage(<ReportIssuePage />);
      await waitFor(() => {
        expect(screen.getByText("报告发放")).toBeTruthy();
      });
      // fixture 有 issuance 单据（RC-ISSUE-01），等待列表行渲染
      await waitFor(() => {
        expect(screen.getByText("RC-ISSUE-01")).toBeTruthy();
      });
    },
  );

  fnTest(
    ["M03.F08.I01"],
    "归档页壳 smoke：渲染标题「报告归档」不炸",
    async () => {
      renderPage(<ReportArchivePage />);
      await waitFor(() => {
        expect(screen.getByText("报告归档")).toBeTruthy();
      });
      // 批R53-UI：头部小字整行撤除——断言状态元数据零残留
      expect(screen.queryByText(/归档后流程结束/)).toBeNull();
      expect(screen.queryByText(/当前环节/)).toBeNull();
      expect(screen.queryByText(/提交后进入/)).toBeNull();
      expect(screen.queryByText(/退回至/)).toBeNull();
    },
  );

  // flow 动作穿透：审核页对 review 单据点行级「审核通过」→ submit 状态流转
  // review → approval。单据离开 review 主列表，同时出现在「我提交的（可撤回）」
  // 区块（flowStatus=approval + lastSubmittedBy=本人）。
  fnTest(
    ["M03.F05.I07"],
    "审核通过动作穿透：review 单据 submit 后流入批准环节",
    async () => {
      renderPage(<ReportReviewPage />);
      await waitFor(() => {
        expect(screen.getByText("RC-PEN-0101")).toBeTruthy();
      });
      const row = screen.getByText("RC-PEN-0101").closest("tr")!;
      const approveBtn = row.querySelector(
        '[data-fn="M03.F05.I07"]',
      ) as HTMLButtonElement;
      expect(approveBtn).not.toBeNull();
      expect(approveBtn.textContent).toContain("审核通过");
      fireEvent.click(approveBtn);
      // runFlow 成功后 notice「已提交 1 条」
      await waitFor(() => {
        expect(screen.getByText("已提交 1 条")).toBeTruthy();
      });
      // 刷新后：该单据仍在页面上，但已挪进「我提交的（可撤回）」区块（行带撤回按钮）
      await waitFor(() => {
        const after = screen.getByText("RC-PEN-0101").closest("tr")!;
        expect(after.textContent).toContain("撤回");
        expect(after.textContent).toContain("批准中");
      });
    },
  );

  // submit → review 双动作穿透：data_entry 单据先提交入 review，再审核通过入 approval。
  // 用数据录入 stage 的 FlowStagePage 参数化形态（同组件，不同 stage）验证
  // act 适配的多阶段连续流转（同一 fixtures 数组原地流转，数据同源）。
  fnTest(
    ["M03.F05.I07"],
    "flow 适配多阶段连续流转：数据录入 → 审核 → 批准",
    async () => {
      const { FlowStagePage } = await import("@/features/flow-pipeline/FlowStagePage");
      // fixture rc-pen-02（RC-PEN-0202）在 data_entry 环节
      const code = "RC-PEN-0202";
      // 第一跳：数据录入页形态提交 → data_entry → review
      const { unmount } = render(
        <AuthProvider>
          <MemoryRouter>
            <FlowStagePage
              title="数据录入"
              stage="data_entry"
              submitLabel="提交"
              dataFn="M03.F03.I01"
              filterDataFn="M03.F03.I07"
              viewDataFn="M03.F09.I01"
              actionDataFn="M03.F03.I02"
            />
          </MemoryRouter>
        </AuthProvider>,
      );
      await waitFor(() => {
        expect(screen.getByText(code)).toBeTruthy();
      });
      const entryRow = screen.getByText(code).closest("tr")!;
      const submitBtn = entryRow.querySelector(
        '[data-fn="M03.F03.I02"]',
      ) as HTMLButtonElement;
      fireEvent.click(submitBtn);
      await waitFor(() => {
        expect(screen.getByText("已提交 1 条")).toBeTruthy();
      });
      unmount();
      cleanup();

      // 第二跳：审核页对同一单据点「审核通过」→ approval
      renderPage(<ReportReviewPage />);
      await waitFor(() => {
        expect(screen.getByText(code)).toBeTruthy();
      });
      const reviewRow = screen.getByText(code).closest("tr")!;
      const approveBtn = reviewRow.querySelector(
        '[data-fn="M03.F05.I07"]',
      ) as HTMLButtonElement;
      fireEvent.click(approveBtn);
      await waitFor(() => {
        expect(screen.getByText("已提交 1 条")).toBeTruthy();
      });
      // 终态：单据进入「我提交的（可撤回）」区块（approval + 本人提交），状态=批准中
      await waitFor(() => {
        const after = screen.getByText(code).closest("tr")!;
        expect(after.textContent).toContain("撤回");
        expect(after.textContent).toContain("批准中");
      });
    },
  );
});
