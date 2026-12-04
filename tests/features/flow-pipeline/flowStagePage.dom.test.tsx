// FlowStagePage（流程阶段通用页，M03.F05-F08 报告审核/批准/发放/归档四页 +
// 接样/数据录入共用）——镜像 nextjs tests/features/flow-pipeline/FlowStagePage.dom.test.tsx
// 用例清单与断言值（2026-12-04 数据录入整页对齐批 Task 2）。
//
// react 适配（对照 nextjs 原文件的换壳点，逐条）：
//   1. nextjs mock "next/navigation" useRouter → react 用 react-router-dom，
//      jsdom 下 MemoryRouter 即可用，无需 mock router；
//   2. nextjs msw server + installShapeAdapters → react 仓 msw 已全拆，
//      数据面改 installRealChain() 真链路（直连真 nextjs :5201），行锚用
//      shared 种子委托书编号（各阶段种子行全非空，见 seedCommissionCodes）；
//   3. nextjs 用 useAuthStore（无用户默认态）→ react 用 AuthProvider +
//      __testSetState 直写 anonymous 态（operator=null；hydrateAuth 见非 idle
//      早退，不会翻回 authenticated——tenant-switcher.dom.test 同款驱动）；
//   4. 数据录入页三态过滤器锚点用 M03.F03.I15（shared 树语义正主）——nextjs
//      原文件传 M03.F03.I07 系上游锚点错位，按 2026-12-03 基准令报人裁挂账，
//      本仓禁私改跟随（Global Constraints ④）。
//   5. 新增一例 operator 缺失钉位（Review Focus 第 2 条）：未登录点提交 →
//      runFlow fail-fast setError 拦动作、无网络请求发出（ADR-0019）。
//   6. 断言值逐字保留：列头十一列文案、三态 option 全部/未提交/已提交、
//      空态文案「暂无『…』环节的单据」、撤回区块标题「我提交的（可撤回）」。
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, waitFor, cleanup, fireEvent, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios from "axios";
import { fnTest } from "../../fn";
import { installRealChain } from "../../helpers/real-chain";
import { AuthProvider, __testSetState, __testReset } from "@/state/auth-context";
import type { AuthState } from "@/api/contracts";
import { FlowStagePage } from "@/features/flow-pipeline/FlowStagePage";

const ANON: AuthState = { kind: "anonymous", value: { kind: "anonymous" } };

beforeEach(() => {
  cleanup();
  installRealChain();
  // operator 缺失态（mirror nextjs 默认无用户）：先直写 anonymous 再挂
  // AuthProvider——hydrateAuth 见非 idle 直接早退，不会翻回 authenticated
  __testReset();
  __testSetState(ANON);
});

afterEach(() => {
  cleanup();
  __testReset();
});

/** FlowStagePage 渲染壳（AuthProvider + MemoryRouter，react 适配点）。 */
function renderPage(props: Parameters<typeof FlowStagePage>[0]) {
  return render(
    <AuthProvider>
      <MemoryRouter>
        <FlowStagePage {...props} />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe("FlowStagePage 行级按钮 data-fn 锚点（4 个 Report 页面共用）", () => {
  // 用 querySelectorAll 查锚点元素 —— 长度 ≥ 1 即 props 传入成功。
  //（列表非空 + viewDataFn/actionDataFn 传到位 → 按钮渲染并带正确 data-fn）

  fnTest(
    ["M03.F05.I01", "M03.F05.I02", "M03.F05.I07", "M03.F05.I04"],
    "审核页：查看详情 + 审核通过 按钮挂 data-fn",
    { timeout: 60_000 },
    async () => {
      const { container } = renderPage({
        title: "报告审核",
        stage: "review",
        submitLabel: "审核通过",
        dataFn: "M03.F05.I01",
        filterDataFn: "M03.F05.I04",
        viewDataFn: "M03.F05.I02",
        actionDataFn: "M03.F05.I07",
      });
      // 列表 fetch 是异步的：waitFor 阶段 1 等 I04 filter select 渲染，
      // 阶段 2 等 row 内 action 列按钮挂上锚点（真链路异步时序比 mock 慢几拍）
      await waitFor(() => {
        expect(container.querySelector('[data-fn="M03.F05.I04"]')).not.toBeNull();
      });
      await waitFor(
        () => {
          expect(
            container.querySelectorAll('[data-fn="M03.F05.I02"]').length,
          ).toBeGreaterThan(0);
          expect(
            container.querySelectorAll('[data-fn="M03.F05.I07"]').length,
          ).toBeGreaterThan(0);
        },
        { timeout: 30_000 },
      );
    },
  );

  fnTest(
    ["M03.F06.I01", "M03.F06.I02", "M03.F06.I05", "M03.F06.I04"],
    "批准页：查看详情 + 批准 按钮挂 data-fn",
    { timeout: 60_000 },
    async () => {
      const { container } = renderPage({
        title: "报告批准",
        stage: "approval",
        submitLabel: "批准",
        dataFn: "M03.F06.I01",
        filterDataFn: "M03.F06.I04",
        viewDataFn: "M03.F06.I02",
        actionDataFn: "M03.F06.I05",
      });
      await waitFor(() => {
        expect(container.querySelector('[data-fn="M03.F06.I04"]')).not.toBeNull();
      });
      await waitFor(
        () => {
          expect(
            container.querySelectorAll('[data-fn="M03.F06.I02"]').length,
          ).toBeGreaterThan(0);
          expect(
            container.querySelectorAll('[data-fn="M03.F06.I05"]').length,
          ).toBeGreaterThan(0);
        },
        { timeout: 30_000 },
      );
    },
  );

  fnTest(
    ["M03.F07.I01", "M03.F07.I02", "M03.F07.I05", "M03.F07.I04"],
    "发放页：查看详情 + 发放 按钮挂 data-fn",
    { timeout: 60_000 },
    async () => {
      const { container } = renderPage({
        title: "报告发放",
        stage: "issuance",
        submitLabel: "发放",
        dataFn: "M03.F07.I01",
        filterDataFn: "M03.F07.I04",
        viewDataFn: "M03.F07.I02",
        actionDataFn: "M03.F07.I05",
      });
      await waitFor(() => {
        expect(container.querySelector('[data-fn="M03.F07.I04"]')).not.toBeNull();
      });
      await waitFor(
        () => {
          expect(
            container.querySelectorAll('[data-fn="M03.F07.I02"]').length,
          ).toBeGreaterThan(0);
          expect(
            container.querySelectorAll('[data-fn="M03.F07.I05"]').length,
          ).toBeGreaterThan(0);
        },
        { timeout: 30_000 },
      );
    },
  );

  fnTest(
    ["M03.F08.I01", "M03.F08.I02", "M03.F08.I05", "M03.F08.I04"],
    "归档页：查看详情 + 归档 按钮挂 data-fn",
    { timeout: 60_000 },
    async () => {
      const { container } = renderPage({
        title: "报告归档",
        stage: "archived",
        submitLabel: "归档",
        dataFn: "M03.F08.I01",
        filterDataFn: "M03.F08.I04",
        viewDataFn: "M03.F08.I02",
        actionDataFn: "M03.F08.I05",
      });
      await waitFor(() => {
        expect(container.querySelector('[data-fn="M03.F08.I04"]')).not.toBeNull();
      });
      await waitFor(
        () => {
          expect(
            container.querySelectorAll('[data-fn="M03.F08.I02"]').length,
          ).toBeGreaterThan(0);
          expect(
            container.querySelectorAll('[data-fn="M03.F08.I05"]').length,
          ).toBeGreaterThan(0);
        },
        { timeout: 30_000 },
      );
    },
  );

  // 接样管理（ReceiptList）与数据录入（DataEntryPage）复用 FlowStagePage 的
  // 三态过滤器；接样页顺带钉三态 option 文案 / 列头十一列 / 撤回区块标题。
  fnTest(
    ["M03.F01.I06"],
    "接样页：三态过滤器挂 data-fn；option 与列头与撤回区块文案逐字",
    { timeout: 60_000 },
    async () => {
      const { container } = renderPage({
        title: "接样管理",
        stage: "receiving",
        submitLabel: "提交",
        dataFn: "M03.F01.I01",
        filterDataFn: "M03.F01.I06",
        viewDataFn: "M03.F09.I01",
        actionDataFn: "M03.F01.I02",
      });
      await waitFor(() => {
        expect(container.querySelector('[data-fn="M03.F01.I06"]')).not.toBeNull();
      });
      // 列头断言前必须等主表数据到达——filter select 是 chrome（恒渲染），
      // 全量并发负载下主列表 fetch 慢于 chrome 数秒，不等数据会拿空 thead
      //（首跑 L4 实锤：headers=[] 假红）
      await waitFor(
        () => {
          expect(container.querySelectorAll("thead th").length).toBe(11);
        },
        { timeout: 30_000 },
      );
      // 三态 option 文案逐字（全部/未提交/已提交）
      const options = Array.from(container.querySelectorAll("select option")).map(
        (o) => o.textContent,
      );
      expect(options).toEqual(["全部", "未提交", "已提交"]);
      // 列头十一列：全选 checkbox + 十个文案列头
      const headers = Array.from(container.querySelectorAll("thead th")).map(
        (th) => th.textContent,
      );
      expect(headers).toEqual([
        "",
        "委托日期",
        "报告名称",
        "合同编号",
        "委托书编号",
        "报告编号",
        "检测类别",
        "接样人",
        "检测结果",
        "状态",
        "操作",
      ]);
      expect(container.querySelector('thead input[aria-label="全选"]')).not.toBeNull();
      // 撤回区块标题逐字（有 stage 即有下一环节 → 撤回区块恒渲染）
      await waitFor(() => {
        expect(screen.getByText("我提交的（可撤回）")).toBeTruthy();
      });
    },
  );

  // 锚点用 shared 树语义正主 M03.F03.I15（数据录入三态过滤器行）——nextjs
  // 原文件传的 filterDataFn 系上游锚点错位，本仓不跟随（文件头注 4）。
  fnTest(
    ["M03.F03.I15"],
    "数据录入页：三态过滤器挂 data-fn（锚点取 shared 树语义正主）",
    { timeout: 60_000 },
    async () => {
      const { container } = renderPage({
        title: "数据录入",
        stage: "data_entry",
        submitLabel: "提交",
        dataFn: "M03.F03.I01",
        filterDataFn: "M03.F03.I15",
        viewDataFn: "M03.F09.I01",
        actionDataFn: "M03.F03.I02",
      });
      await waitFor(() => {
        expect(container.querySelector('[data-fn="M03.F03.I15"]')).not.toBeNull();
      });
    },
  );
});

describe("FlowStagePage 行为钉位", () => {
  // 工程设施/ADR-0019 钉位用例：不挂 fn ID 的见下（operator 缺失例挂
  // 接样提交动作 ID——fail-fast 分支保护的就是这个动作）。

  fnTest(
    ["M03.F01.I02"],
    "接样页：操作人身份缺失点提交走 fail-fast 错误条拦动作且无网络请求发出",
    { timeout: 60_000 },
    async () => {
      const { container } = renderPage({
        title: "接样管理",
        stage: "receiving",
        submitLabel: "提交",
        dataFn: "M03.F01.I01",
        filterDataFn: "M03.F01.I06",
        viewDataFn: "M03.F09.I01",
        actionDataFn: "M03.F01.I02",
      });
      // 行就绪后挂请求计数拦截器（此刻在途请求已清零）。行复选框到位由下方
      // waitFor 保证——「我提交的」子表 chrome 自带 InlineLoading 行，
      // `tbody tr>0` 会被它提前满足（首跑 L4 实锤假红），不能拿它当行就绪信号
      const spy = vi.fn();
      const interceptorId = axios.interceptors.request.use(spy);
      try {
        const before = spy.mock.calls.length;
        // 勾选首行 → 点批量提交（operator=null → runFlow 入口 fail-fast）
        const rowCheckbox = await waitFor(() => {
          const el = container.querySelector(
            'tbody input[aria-label^="选择"]',
          ) as HTMLInputElement | null;
          expect(el).not.toBeNull();
          return el!;
        });
        fireEvent.click(rowCheckbox);
        fireEvent.click(screen.getByRole("button", { name: "批量提交" }));
        // 错误条可见（ADR-0019：缺失不兜底字面量，fail-fast 拦动作）
        await waitFor(() => {
          expect(screen.getByRole("alert").textContent).toBe(
            "未登录：缺少操作人身份，无法执行流程操作",
          );
        });
        // 无网络请求发出（fail-fast 在 act 调用之前拦下）
        expect(spy.mock.calls.length).toBe(before);
      } finally {
        axios.interceptors.request.eject(interceptorId);
      }
    },
  );

  // 工程设施用例（不挂 fn ID）：空态文案逐字——搜一个必然无命中的关键字，
  // 真链路下列表空 → 空态文案「暂无『接样中』环节的单据」。
  it(
    "接样页：搜索无命中时空态文案逐字（暂无「接样中」环节的单据）",
    { timeout: 60_000 },
    async () => {
      const { container } = renderPage({
        title: "接样管理",
        stage: "receiving",
        submitLabel: "提交",
        dataFn: "M03.F01.I01",
        filterDataFn: "M03.F01.I06",
        viewDataFn: "M03.F09.I01",
        actionDataFn: "M03.F01.I02",
      });
      // 先等首载完成（thead 到位 = 数据到达）再搜索——否则首载响应晚于搜索
      // 响应落列表，空态被行覆盖（同款 chrome 提前满足假红风险）
      await waitFor(
        () => {
          expect(container.querySelectorAll("thead th").length).toBe(11);
        },
        { timeout: 30_000 },
      );
      const input = screen.getByPlaceholderText("搜索委托书编号/报告编号/接样人");
      fireEvent.change(input, { target: { value: "WS-NO-SUCH-CODE-ZZZ" } });
      fireEvent.click(screen.getByRole("button", { name: "搜索" }));
      await waitFor(
        () => {
          expect(screen.getByText("暂无「接样中」环节的单据")).toBeTruthy();
        },
        { timeout: 30_000 },
      );
    },
  );
});
