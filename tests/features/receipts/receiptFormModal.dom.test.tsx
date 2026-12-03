// ReceiptFormModal 接线（ReceiptsList 文件内替换旧新建/编辑对话框）真链路测试——
// 锚 M03.F03.I01（内嵌样品管理区块 = 样品列表 GET /api/samples?receiptId= 消费面）。
//
// 断言面：编辑态 ReceiptFormModal 内嵌 SampleManagerModal（inline）可见——
// 建样链 ReceiptsList → ReceiptFormModal → (inline) SampleManagerModal 的接线证明。
//
// 隔离纪律：TEST 接样单（WS-TEST-T6-RFM 前缀）beforeEach 清场 + afterEach 回收，
// 不碰种子行。ReceiptFormModal 消费 useAuth → 渲染包 AuthProvider（App 壳在
// 生产树里挂，测试内补挂）。
import { describe, expect, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { fnTest } from "../../fn";
import { installRealChain } from "../../helpers/real-chain";
import { AuthProvider } from "@/state/auth-context";
import {
  receiptsCreateReceipt,
  receiptsDeleteReceipt,
  receiptsListReceipts,
} from "@/api/endpoints/receipts/receipts";
import { ReceiptsList } from "@/features/receipts/ReceiptsList";

const TEST_CODE = "WS-TEST-T6-RFM-1";

async function deleteTestRows(): Promise<void> {
  const stale = await receiptsListReceipts({
    keyword: "WS-TEST-T6-RFM",
    page: 1,
    pageSize: 100,
  });
  for (const row of stale.data.items) {
    await receiptsDeleteReceipt(row.id).catch(() => {});
  }
}

// hook 级 30s：清场 list + DELETE 走 :5201 → 远程 PG 多 RTT；用例 45s 档。
beforeEach(async () => {
  installRealChain();
  await deleteTestRows();
}, 30_000);

afterEach(async () => {
  await deleteTestRows();
}, 30_000);

describe("接样表单接线（建样链入口）", () => {
  fnTest(
    ["M03.F03.I01"],
    "编辑接样单弹窗内嵌样品管理区块可见（建样链 ReceiptsList → 表单 → 样品管理）",
    { timeout: 45_000 },
    async () => {
      const created = await receiptsCreateReceipt({
        contractId: "CONTRACT-001",
        commissionCode: TEST_CODE,
        commissionDate: "2099-12-31",
        projectName: "T6 建样链接线用例",
        clientUnit: "T6 测试委托单位",
        testCategory: "见证取样",
        sampleSource: "现场抽样",
        categoryCode: "RN-105-2",
        receivedBy: "t6-tester",
      });
      expect(created.data.id).toBeTruthy();

      render(
        <AuthProvider>
          <MemoryRouter>
            <ReceiptsList />
          </MemoryRouter>
        </AuthProvider>,
      );
      // TEST 行（commissionDate=2099 倒序排首）→ 点其行内「编辑」
      await waitFor(() => {
        expect(screen.getByText(TEST_CODE)).toBeTruthy();
      });
      const row = screen.getByText(TEST_CODE).closest("tr")!;
      const edit = [...row.querySelectorAll("button")].find(
        (b) => b.textContent === "编辑",
      );
      expect(edit).toBeTruthy();
      fireEvent.click(edit!);
      // 编辑态弹窗标题 + 内嵌样品管理区块（inline 模式无遮罩直接嵌区块）
      await waitFor(() => {
        expect(screen.getByText("编辑接样单")).toBeTruthy();
        expect(screen.getByText(`样品管理 — ${TEST_CODE}`)).toBeTruthy();
      });
    },
  );
});
