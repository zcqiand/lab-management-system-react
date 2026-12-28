// 六语内页波 R-D1（2026-12-27，Phase 1 UI chrome）：接样列表/详情页词条与接线。
// 工程设施测试（不挂功能 ID）：默认 zh-CN 保持既有字面量；切 en 后即时重译。
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { DEFAULT_LOCALE, setLocale, t } from "@/i18n";
import { AuthProvider, __testReset, __testSetState } from "@/state/auth-context";
import type { AuthState } from "@/api/contracts";

const { receiptRow } = vi.hoisted(() => ({
  receiptRow: {
    id: "rc-en-01",
    tenantId: "T1",
    commissionCode: "WS-EN-001",
    commissionDate: "2026-12-01",
    categoryCode: "steel",
    contractId: "c-1",
    testCategory: "委托检验",
    receivedBy: "实验员",
    sampleSource: "施工送检",
    flowStatus: "receiving",
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
    flowHistory: [
      {
        action: "return",
        from: "task_assignment",
        to: "receiving",
        at: "2026-12-02T10:00:00Z",
        operator: "alice",
        reason: "资料不全",
      },
      {
        action: "submit",
        from: "receiving",
        to: "task_assignment",
        at: "2026-12-01T10:00:00Z",
        operator: "bob",
      },
    ],
  },
}));

vi.mock("@/api/endpoints/receipts/receipts", () => {
  // 「我提交的（可撤回）」子表按 flowStatus=nextStage 查询——同 fixture 只回给
  // 主表（receiving），子表回空，避免同一 commissionCode 双渲染撞唯一文本锚。
  const list = (params?: { flowStatus?: string }) =>
    Promise.resolve({
      data:
        params?.flowStatus === "task_assignment"
          ? { items: [], total: 0 }
          : { items: [receiptRow], total: 1 },
    });
  const act = () => Promise.resolve({ data: [] });
  return {
    receiptsListReceipts: vi.fn(list),
    receiptsGetReceipt: vi.fn(() => Promise.resolve({ data: receiptRow })),
    receiptsCreateReceipt: vi.fn(() => Promise.resolve({ data: receiptRow })),
    receiptsUpdateReceipt: vi.fn(() => Promise.resolve({ data: receiptRow })),
    receiptsDeleteReceipt: vi.fn(() => Promise.resolve({ data: {} })),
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

vi.mock("@/api/endpoints/samples/samples", () => ({
  samplesListSamples: vi.fn(() => Promise.resolve({ data: { items: [], total: 0 } })),
}));

vi.mock("@/api/endpoints/test-records/test-records", () => ({
  testRecordsListTestRecords: vi.fn(() =>
    Promise.resolve({ data: { items: [], total: 0 } }),
  ),
}));

vi.mock("@/features/receipts/ReceiptFormModal", () => ({
  ReceiptFormModal: () => null,
}));

vi.mock("@/features/data-entry/ReportPreviewModal", () => ({
  ReportPreviewModal: () => null,
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { ReceiptsList } from "@/features/receipts/ReceiptsList";
import { ReceiptDetail } from "@/features/receipts/ReceiptDetail";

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

function renderList() {
  return render(
    <AuthProvider>
      <MemoryRouter>
        <ReceiptsList />
      </MemoryRouter>
    </AuthProvider>,
  );
}

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={["/receipts/rc-en-01"]}>
      <Routes>
        <Route path="/receipts/:id" element={<ReceiptDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  cleanup();
  __testReset();
  __testSetState(AUTHED);
  setLocale(DEFAULT_LOCALE);
});

afterEach(() => {
  cleanup();
  __testReset();
  setLocale(DEFAULT_LOCALE);
});

describe("六语内页波 R-D1：接样列表/详情词条与接线", () => {
  it("词目录：zh-CN 保持既有字面量，en 六语目录齐备", () => {
    expect(t("receipts.title")).toBe("接样管理");
    expect(t("receipts.new")).toBe("新建接样");
    expect(t("receipts.submitted")).toBe("已提交");
    expect(t("receipts.deleteTitle")).toBe("删除确认");
    expect(t("receipts.deleteConfirm", { code: "WS-1" })).toBe(
      "确定删除接样「WS-1」？其下样品与检测记录将一并删除。",
    );
    expect(t("receipts.contractsLoadFailed", { message: "x" })).toBe(
      "合同列表加载失败：x",
    );
    expect(t("receipt.retest.double")).toBe("双倍复验");
    expect(t("receiptDetail.pageTitle", { code: "C1" })).toBe("接样单详情 — C1");
    expect(t("receiptDetail.preview")).toBe("报告预览");
    expect(t("receiptDetail.back")).toBe("返回");
    expect(t("receiptDetail.flowHistory")).toBe("流程历史");
    expect(t("receiptDetail.testData")).toBe("检测数据");

    setLocale("en");
    expect(t("receipts.title")).toBe("Receipt Management");
    expect(t("receipts.new")).toBe("New Receipt");
    expect(t("receipts.submitted")).toBe("Submitted");
    expect(t("receipts.saveFailed", { message: "x" })).toBe("Save failed: x");
    expect(t("receipts.deleteFailed", { message: "x" })).toBe("Delete failed: x");
    expect(t("receipts.deleteTitle")).toBe("Confirm Deletion");
    expect(t("receipts.deleteConfirm", { code: "WS-1" })).toBe(
      'Delete receipt "WS-1"? Its samples and test records will also be deleted.',
    );
    expect(t("receipts.contractsLoadFailed", { message: "x" })).toBe(
      "Failed to load contracts: x",
    );
    expect(t("receipt.retest.none")).toBe("None");
    expect(t("receipt.retest.double")).toBe("Double Retest");
    expect(t("receipt.retest.original")).toBe("Original Retest");
    expect(t("receiptDetail.pageTitle", { code: "C1" })).toBe("Receipt Detail — C1");
    expect(t("receiptDetail.preview")).toBe("Report Preview");
    expect(t("receiptDetail.back")).toBe("Back");
    expect(t("receiptDetail.flowHistory")).toBe("Flow History");
    expect(t("receiptDetail.testData")).toBe("Test Data");
  });

  it("ReceiptsList：en 下标题/新建按钮/行操作/删除确认即时重译", async () => {
    setLocale("en");
    renderList();
    await waitFor(() => {
      expect(screen.getByText("Receipt Management")).toBeTruthy();
    });
    await waitFor(() => {
      expect(screen.getByText("WS-EN-001")).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: "New Receipt" })).toBeTruthy();
    const row = screen.getByText("WS-EN-001").closest("tr")!;
    const editBtn = row.querySelector('[data-fn="M03.F01.I04"]') as HTMLButtonElement;
    const delBtn = row.querySelector('[data-fn="M03.F01.I05"]') as HTMLButtonElement;
    expect(editBtn.textContent).toContain("Edit");
    expect(delBtn.textContent).toContain("Delete");
  });

  it("ReceiptDetail：zh-CN 默认面保持既有字面量", async () => {
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText("接样单详情 — WS-EN-001")).toBeTruthy();
    });
    expect(screen.getByText("委托书编号：")).toBeTruthy();
    expect(screen.getByText("流程状态：")).toBeTruthy();
    expect(screen.getByText("流程历史")).toBeTruthy();
    expect(screen.getByText("检测数据")).toBeTruthy();
    expect(screen.getByRole("button", { name: "报告预览" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "返回" })).toBeTruthy();
    expect(screen.getByText("操作人：alice")).toBeTruthy();
    expect(screen.getByText("备注：资料不全")).toBeTruthy();
    expect(screen.getByText("分配中 → 接样中")).toBeTruthy();
  });

  it("ReceiptDetail：en 下标题/字段标签/时间线/空态即时重译", async () => {
    setLocale("en");
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText("Receipt Detail — WS-EN-001")).toBeTruthy();
    });
    expect(screen.getByText("Commission Code:")).toBeTruthy();
    expect(screen.getByText("Flow Status:")).toBeTruthy();
    expect(screen.getByText("Flow History")).toBeTruthy();
    expect(screen.getByText("Test Data")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Report Preview" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
    expect(screen.getByText("Submit")).toBeTruthy();
    expect(screen.getByText("Return")).toBeTruthy();
    expect(screen.getByText("Operator: alice")).toBeTruthy();
    expect(screen.getByText("Remark: 资料不全")).toBeTruthy();
    expect(screen.getByText("Assigning → Receiving")).toBeTruthy();
    expect(screen.getByText("Receiving → Assigning")).toBeTruthy();
    expect(screen.getByText("(No test records)")).toBeTruthy();
  });
});
