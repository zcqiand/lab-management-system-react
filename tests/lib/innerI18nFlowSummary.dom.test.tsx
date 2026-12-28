// 六语内页波 R-C（2026-12-27，Phase 1 UI chrome）：流程页/汇总页/报告四页词条与接线。
// 工程设施测试（不挂功能 ID）：默认 zh-CN 保持既有字面量；切 en 后即时重译。
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DEFAULT_LOCALE, setLocale, t } from "@/i18n";
import { flowStageLabel } from "@/lib/flow-labels";
import { AuthProvider, __testReset, __testSetState } from "@/state/auth-context";
import type { AuthState } from "@/api/contracts";

vi.mock("@/api/endpoints/receipts/receipts", () => {
  const list = () => Promise.resolve({ data: { items: [], total: 0 } });
  const act = () => Promise.resolve({ data: [] });
  return {
    receiptsListReceipts: vi.fn(list),
    receiptsActFlowApprove: vi.fn(act),
    receiptsActFlowArchived: vi.fn(act),
    receiptsActFlowAssigning: vi.fn(act),
    receiptsActFlowDataEntry: vi.fn(act),
    receiptsActFlowIssuance: vi.fn(act),
    receiptsActFlowReceiving: vi.fn(act),
    receiptsActFlowReview: vi.fn(act),
    receiptsAssignTask: vi.fn(),
  };
});

vi.mock("@/api/endpoints/report-names/report-names", () => ({
  reportNamesListReportNames: vi.fn(() =>
    Promise.resolve({ data: { items: [], total: 0 } }),
  ),
}));

vi.mock("@/api/endpoints/contracts/contracts", () => ({
  contractsListContracts: vi.fn(() => Promise.resolve({ data: { items: [], total: 0 } })),
}));

vi.mock("@/api/endpoints/summary/summary", () => ({
  summaryGetReportSummary: vi.fn(() =>
    Promise.resolve({
      data: {
        summaryName: "汇总",
        columns: [
          { key: "commissionCode", label: "委托编号" },
          { key: "flowStatus", label: "流程状态" },
        ],
        rows: [],
      },
    }),
  ),
  summaryGetDashboardStats: vi.fn(() =>
    Promise.resolve({
      data: {
        contractCount: 4,
        receiptCount: 5,
        sampleCount: 6,
        pendingTaskCount: 7,
        reportCountByStatus: { draft: 1, reviewing: 2, issued: 3 },
        todayTestCount: 8,
        reportOutputByStatus: { generated: 1, pending: 2, issued: 3 },
        qualifiedRateByMaterial: {
          concrete: { rate: 0.9, pass: 9, total: 10 },
          rebar: { rate: 0.8, pass: 8, total: 10 },
          sand: { rate: 0.7, pass: 7, total: 10 },
        },
        funnelByStage: {
          pending_collect: 1,
          received: 2,
          testing: 3,
          reporting: 4,
          reviewing: 5,
          issued: 6,
        },
      },
    }),
  ),
}));

import ReportReviewPage from "@/features/reports/ReportReviewPage";
import { SummaryList } from "@/features/summary/SummaryList";
import { TaskAssignmentList } from "@/features/task-assignment/TaskAssignmentList";

const ANON: AuthState = { kind: "anonymous", value: { kind: "anonymous" } };

function renderShell(node: React.ReactElement) {
  return render(
    <AuthProvider>
      <MemoryRouter>{node}</MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(() => {
  cleanup();
  __testReset();
  __testSetState(ANON);
  setLocale(DEFAULT_LOCALE);
});

afterEach(() => {
  cleanup();
  __testReset();
  setLocale(DEFAULT_LOCALE);
});

describe("六语内页波 R-C：词目录", () => {
  it("flow/task/report/dash 键 zh-CN 原字面量且 en 可用", () => {
    expect(t("flow.stage.receiving")).toBe("接样中");
    expect(t("flow.result.pass")).toBe("合格");
    expect(t("flow.emptyStage", { stage: "接样中" })).toBe("暂无「接样中」环节的单据");
    expect(t("flow.actionNotice", { action: "提交", count: 1 })).toBe("已提交 1 条");
    expect(t("flow.submitted.desc", { stage: "批准中" })).toBe(
      "已提交至「批准中」且未被处理的单据，可由提交人主动撤回",
    );
    expect(t("flow.batchWithdraw", { count: 2 })).toBe("批量撤回（2）");
    expect(t("task.title")).toBe("任务安排");
    expect(t("report.review.title")).toBe("报告审核");
    expect(t("report.review.submit")).toBe("审核通过");
    expect(t("dash.summaryTitle")).toBe("报告汇总");
    expect(t("dash.categoryLabel")).toBe("报告类别");
    expect(t("dash.contractCount")).toBe("合同数");
    expect(t("dash.draftCount", { count: 1 })).toBe("草稿：1");
    expect(t("dash.total", { count: 3 })).toBe("合计 3 项");
    expect(flowStageLabel("receiving")).toBe("接样中");

    setLocale("en");
    expect(t("flow.stage.receiving")).toBe("Receiving");
    expect(t("flow.result.pass")).toBe("Pass");
    expect(t("flow.actionNotice", { action: "Submit", count: 1 })).toBe(
      "Submit 1 item(s)",
    );
    expect(t("task.title")).toBe("Task Assignment");
    expect(t("report.review.title")).toBe("Report Review");
    expect(t("report.review.submit")).toBe("Approve");
    expect(t("dash.summaryTitle")).toBe("Report Summary");
    expect(t("dash.categoryLabel")).toBe("Report Category");
    expect(t("dash.contractCount")).toBe("Contracts");
    expect(t("dash.draftCount", { count: 1 })).toBe("Draft: 1");
    expect(t("dash.total", { count: 3 })).toBe("Total 3 items");
    expect(flowStageLabel("receiving")).toBe("Receiving");
  });
});

describe("六语内页波 R-C：流程/报告页", () => {
  it("zh-CN 默认面保持既有字面量（报告审核页）", async () => {
    renderShell(<ReportReviewPage />);
    expect(await screen.findByText("报告审核")).toBeTruthy();
    expect(screen.getByPlaceholderText("搜索委托书编号/报告编号/接样人")).toBeTruthy();
    expect(screen.getByRole("button", { name: "搜索" })).toBeTruthy();
    expect(screen.getByText("我提交的（可撤回）")).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText("暂无「审核中」环节的单据")).toBeTruthy();
    });
  });

  it("en 下报告审核页走六语目录（标题/表头/空态/批量条）", async () => {
    setLocale("en");
    renderShell(<ReportReviewPage />);
    expect(await screen.findByText("Report Review")).toBeTruthy();
    expect(
      screen.getByPlaceholderText("Search commission code / report code / receiver"),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Search" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Batch Approve" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Batch Return" })).toBeTruthy();
    expect(screen.getByText("Submitted by me (withdrawable)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Batch Withdraw (0)" })).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText('No documents in stage "Under Review"')).toBeTruthy();
    });
    const headers = Array.from(document.querySelectorAll("thead th")).map(
      (th) => th.textContent,
    );
    expect(headers).toContain("Commission Date");
    expect(headers).toContain("Report Name");
    expect(headers).toContain("Contract Code");
    expect(headers).toContain("Commission Code");
    expect(headers).toContain("Report Code");
    expect(headers).toContain("Test Category");
    expect(headers).toContain("Received By");
    expect(headers).toContain("Result");
    expect(headers).toContain("Status");
    expect(headers).toContain("Actions");
  });

  it("en 下任务安排页走六语目录（标题/扩展列/空态）", async () => {
    setLocale("en");
    renderShell(<TaskAssignmentList />);
    expect(await screen.findByText("Task Assignment")).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText('No documents in stage "Assigning"')).toBeTruthy();
    });
    const headers = Array.from(document.querySelectorAll("thead th")).map(
      (th) => th.textContent,
    );
    expect(headers).toContain("Assignee");
    expect(headers).toContain("Planned Test Date");
  });
});

describe("六语内页波 R-C：汇总/仪表盘页", () => {
  it("zh-CN 默认面保持既有字面量", async () => {
    render(<SummaryList />);
    expect(await screen.findByText("报告汇总")).toBeTruthy();
    expect(screen.getByText("报告类别")).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText("合同数")).toBeTruthy();
      expect(screen.getByText("核心指标")).toBeTruthy();
    });
    expect(screen.getByText(/草稿：1/)).toBeTruthy();
  });

  it("en 下汇总页与仪表盘走六语目录", async () => {
    setLocale("en");
    render(<SummaryList />);
    expect(await screen.findByText("Report Summary")).toBeTruthy();
    expect(screen.getByText("Report Category")).toBeTruthy();
    expect(screen.getByText("No reports")).toBeTruthy();
    expect(screen.getByText("Contracts")).toBeTruthy();
    expect(screen.getByText("By Status")).toBeTruthy();
    expect(screen.getByText("Draft: 1")).toBeTruthy();
    expect(screen.getByText("Key Metrics")).toBeTruthy();
    expect(screen.getByText("Tests Today")).toBeTruthy();
    expect(screen.getByText("Pass Rate")).toBeTruthy();
    expect(screen.getByText("Test Task Status")).toBeTruthy();
    expect(screen.getByText("Total 21 items")).toBeTruthy();
  });
});
