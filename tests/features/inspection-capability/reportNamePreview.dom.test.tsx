// 报告名称预览弹窗 dom 测试（照搬 nextjs 同名用例集——2026-12-03 前端功能面对齐批
// Task 4）。msw 已拆 → 真链路 installRealChain：六端点预览装载全走 rules :5214
// （src/api/rules-dispatch.ts 前缀分流），种子锚 RN-101（水泥）/RN-102-1（钢筋力学
// 性能）来自 shared seeds inspection_report_names，globalSetup 每次灌库 upsert。
// 用例背景（nextjs 2026-11-18 用户报）：水泥两抗折参数通用 link 同指一界面，逐参数
// 渲染成两卡——裁定不去重（3 天/28 天是两次真实录入会话），卡头显示真实参数名。
// 本文件同时是 DynamicFormRenderer 预览渲染冒烟面：schema 卡表头列锚
//（「破坏荷载 (kN)」等 input 列头只在 schema 驱动渲染出现，通用采集卡回退面无表头）。
// 只读用例集：预览 mock 纯展示（readOnly + onChange noop），零数据副作用。
import { describe, expect, beforeEach } from "vitest";
import { render, screen, waitFor, within, fireEvent } from "@testing-library/react";
import { fnTest } from "../../fn";
import { installRealChain } from "../../helpers/real-chain";
import { ReportNamePreviewModal } from "@/features/inspection-capability/ReportNamePreviewModal";

beforeEach(() => {
  installRealChain();
});

describe("报告名称预览弹窗（真链路 rules）", () => {
  fnTest(
    ["M06.F09.I02"],
    "水泥报告名：3 天/28 天抗折同界面两卡各带真实参数名（不是两个一模一样的卡）",
    { timeout: 45_000 },
    async () => {
      render(<ReportNamePreviewModal code="RN-101" name="水泥" onClose={() => {}} />);
      await waitFor(
        () => {
          expect(screen.getByText(/3 天抗折强度/)).toBeTruthy();
          expect(screen.getByText(/28 天抗折强度/)).toBeTruthy();
          // 渲染冒烟：抗折 schema 卡表头（cement-flexural，两参数通用 link 同卡 → 两卡）
          expect(
            screen.getAllByRole("columnheader", { name: "破坏荷载 (kN)" }).length,
          ).toBeGreaterThanOrEqual(2);
        },
        { timeout: 45_000 },
      );
      // 设计克制原则 1（零废话文案）：说明行退役（2026-11-28 用户点名）
      expect(screen.queryByText(/实际录入以数据录入页为准/)).toBeNull();
    },
  );

  fnTest(
    ["M06.F09.I02"],
    "序号只挂参数界面段（样品界面段无序号；参数段自 1 连续编号）",
    { timeout: 45_000 },
    async () => {
      // 有样品界面绑定的种子报告名（sri-rebar-mech）——零绑定报告名鉴别不了旧形状
      render(
        <ReportNamePreviewModal code="RN-102-1" name="钢筋力学性能" onClose={() => {}} />,
      );
      await waitFor(
        () => {
          expect(screen.getAllByText(/屈服强度/).length).toBeGreaterThan(0);
        },
        { timeout: 45_000 },
      );
      const specimenSection = screen.getByLabelText("样品界面");
      const paramSection = screen.getByLabelText("参数界面");
      // 样品段零序号
      expect(within(specimenSection).queryAllByText(/^\d+\.$/)).toEqual([]);
      // 参数段连续编号：1. 2. 3. … 不跳号
      const nums = within(paramSection)
        .getAllByText(/^\d+\.$/)
        .map((el) => el.textContent);
      expect(nums.length).toBeGreaterThanOrEqual(2);
      expect(nums).toEqual(nums.map((_, i) => `${i + 1}.`));
    },
  );

  fnTest(
    ["M06.F09.I02"],
    "预览弹窗标题栏可拖拽（点住移动，标题栏 pointer 位移到面板）",
    { timeout: 45_000 },
    async () => {
      render(<ReportNamePreviewModal code="RN-101" name="水泥" onClose={() => {}} />);
      await waitFor(
        () => {
          expect(screen.getByText(/3 天抗折强度/)).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      const dialog = screen.getByRole("dialog");
      const panel = dialog.firstElementChild as HTMLElement;
      expect(panel.style.transform).toBe("");
      const header = screen.getByRole("heading", {
        name: "预览 — 水泥（RN-101）",
      }).parentElement as HTMLElement;
      fireEvent.pointerDown(header, { clientX: 100, clientY: 100, button: 0 });
      fireEvent.pointerMove(window, { clientX: 140, clientY: 130 });
      fireEvent.pointerUp(window, { clientX: 140, clientY: 130 });
      expect(panel.style.transform).toContain("translate(40px");
      expect(panel.style.transform).toContain("30px");
    },
  );

  fnTest(
    ["M06.F09.I02"],
    "标题栏最大化/恢复切换（最大化清拖拽位移，恢复回常规框）",
    { timeout: 45_000 },
    async () => {
      render(<ReportNamePreviewModal code="RN-101" name="水泥" onClose={() => {}} />);
      await waitFor(
        () => {
          expect(screen.getByText(/3 天抗折强度/)).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      const panelOf = () => screen.getByRole("dialog").firstElementChild as HTMLElement;
      const headerBarOf = () =>
        screen.getByRole("heading", {
          name: "预览 — 水泥（RN-101）",
        }).parentElement as HTMLElement;
      // 初始：非最大化（保持 max-w 框），标题栏三钮齐全（刷新/最大化/关闭）
      expect(panelOf().className).not.toContain("max-w-none");
      expect(
        within(headerBarOf()).getByRole("button", { name: "刷新数据" }),
      ).toBeTruthy();
      expect(screen.getByRole("button", { name: "最大化" })).toBeTruthy();
      // 先拖走再最大化：位移被清（满屏面板带 translate 无意义）
      fireEvent.pointerDown(headerBarOf(), { clientX: 100, clientY: 100, button: 0 });
      fireEvent.pointerMove(window, { clientX: 140, clientY: 130 });
      fireEvent.pointerUp(window, { clientX: 140, clientY: 130 });
      expect(panelOf().style.transform).toContain("translate(40px");
      fireEvent.click(screen.getByRole("button", { name: "最大化" }));
      expect(panelOf().className).toContain("max-w-none");
      expect(panelOf().style.transform).toBe("");
      expect(screen.getByRole("button", { name: "恢复" })).toBeTruthy();
      // 恢复：回常规框
      fireEvent.click(screen.getByRole("button", { name: "恢复" }));
      expect(panelOf().className).not.toContain("max-w-none");
      // 关闭钮统一 lucide 图标，可访问名=「关闭」（不再用 × 字符）；
      // 标题栏作用域断言（底部另有文字「关闭」钮，不能全局撞名）
      expect(within(headerBarOf()).getByRole("button", { name: "关闭" })).toBeTruthy();
    },
  );
});
