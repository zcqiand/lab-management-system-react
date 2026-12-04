import { describe, expect, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { fnTest } from "../../fn";
import {
  installRealChain,
  renderedCommissionCodes,
  seedCommissionCodes,
} from "../../helpers/real-chain";
import { AuthProvider, __testSetState, __testReset } from "@/state/auth-context";
import type { AuthState } from "@/api/contracts";
import { DataEntryPage } from "@/features/data-entry/DataEntryPage";

// 整页装配走 FlowStagePage（useAuth 消费方）——react 适配：AuthProvider +
// anonymous 直写（Task 2 同款驱动；ANON 下 fetchSubmitted 短路，不影响列表）
const ANON: AuthState = { kind: "anonymous", value: { kind: "anonymous" } };

/**
 * M03.F03 数据录入整页 smoke —— 真链路（直连真 nextjs :5201，msw 已拆）。
 *
 * 2026-12-04 数据录入整页对齐批 Task 3 改形（镜像 nextjs FlowStagePage 装配 +
 * 双栏 EntryModal 工作台）：
 *   - 列表页 = FlowStagePage（title/stage/submitLabel/canReturn/rowActions），
 *     行结构换十一列流程表；行锚改用「已渲染委托书编号」（强就绪信号——
 *     chrome 行/撤回区块行不满足行计数弱锚，Task 2 同款纪律）。
 *   - 弹窗 = 双栏 EntryModal（手写 overlay div，非 Radix portal），标题
 *     「录入检测结果 — <委托书编号>」，footer「保存」按钮名不变。
 *
 * 数据源：列表 = lab_test.sample_receipts（flowStatus=data_entry 过滤，种子固定）；
 * 弹窗 = GET /api/samples、/api/inspection/parameters、/api/test-records
 * （真 nextjs 路由）。
 */

beforeEach(() => {
  cleanup();
  installRealChain();
  __testReset();
  __testSetState(ANON);
});

afterEach(() => {
  cleanup();
  __testReset();
});

/** 渲染壳（AuthProvider + MemoryRouter，FlowStagePage useAuth 消费前置）。 */
function renderPage() {
  return render(
    <AuthProvider>
      <MemoryRouter>
        <DataEntryPage />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe("M03.F03 数据录入", () => {
  fnTest(
    ["M03.F03.I01"],
    "数据录入：渲染标题 + 列表行（真库 data_entry 种子数据穿透）",
    { timeout: 45_000 },
    async () => {
      renderPage();
      // 强就绪信号：委托书编号出现在表格行（title 是 chrome 恒渲染，不能当
      // 数据就绪锚；编号渲染 = 主列表行真到达）
      await waitFor(() => {
        expect(screen.getByText("数据录入")).toBeTruthy();
        expect(renderedCommissionCodes().length).toBeGreaterThan(0);
      });
      // 种子锚：渲染出的委托书编号非空且 ⊆ shared 种子的 data_entry 编号集
      const allowed = seedCommissionCodes("data_entry");
      const rendered = renderedCommissionCodes();
      expect(rendered.length).toBeGreaterThan(0);
      for (const code of rendered) expect(allowed.has(code)).toBe(true);
    },
  );

  fnTest(
    ["M03.F03.I03"],
    "数据录入：行内「录入结果」按钮打开双栏工作台（标题 录入检测结果 — <委托书编号>）",
    { timeout: 45_000 },
    async () => {
      renderPage();
      await waitFor(() => {
        expect(renderedCommissionCodes().length).toBeGreaterThan(0);
      });
      const entryBtns = await waitFor(() => {
        const btns = screen.queryAllByRole("button", { name: "录入结果" });
        expect(btns.length).toBeGreaterThan(0);
        return btns;
      });
      fireEvent.click(entryBtns[0]!);
      // 双栏工作台标题「录入检测结果 — <委托书编号>」（镜像 nextjs 弹窗头）
      await waitFor(() => {
        const titles = screen.getAllByRole("heading", { name: /录入检测结果 —/ });
        expect(titles.length).toBeGreaterThan(0);
      });
    },
  );

  fnTest(
    ["M03.F03.I02"],
    "数据录入：工作台 footer「保存」按钮可见（统一保存锚点，加载门后随 footer 出现）",
    { timeout: 45_000 },
    async () => {
      renderPage();
      await waitFor(() => {
        expect(renderedCommissionCodes().length).toBeGreaterThan(0);
      });
      const entryBtns = await waitFor(() => {
        const btns = screen.queryAllByRole("button", { name: "录入结果" });
        expect(btns.length).toBeGreaterThan(0);
        return btns;
      });
      fireEvent.click(entryBtns[0]!);
      await waitFor(() => {
        expect(screen.getByRole("button", { name: "保存" })).toBeTruthy();
      });
    },
  );
});
