// SpecimenInterfaceList（样品界面维护，REQ-2026-042 M06.F09）真链路 DOM 测试。
//
// 照搬 nextjs tests/features/inspection-capability/specimenInterfaceList.dom.test.tsx
// 用例集（2026-12-03 前端功能面对齐批 Task 3），msw 已拆 → 真链路 installRealChain：
//   - 主表 /api/report-name-interfaces 与 junction links 均走 rules :5214
//     （src/api/rules-dispatch.ts 前缀分流），种子 sri-* 5 行来自 shared seeds
//     inspection_report_name_interfaces（globalSetup 每次灌库 upsert）。
//   - I02 预览按钮：Task 4 解禁接线（ParamInterfacePreviewModal + DynamicFormRenderer
//     已入库）→ 本用例断言真弹窗（点击开预览、schema 字段 label 渲染可见）。
// 只读用例集：不调 POST/PUT/DELETE，零数据副作用（拖拽是纯客户端 pointer 事件）。
import { describe, expect, beforeEach } from "vitest";
import { render, screen, waitFor, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fnTest } from "../../fn";
import { installRealChain } from "../../helpers/real-chain";
import { SpecimenInterfaceList } from "@/features/inspection-capability/SpecimenInterfaceList";

beforeEach(() => {
  installRealChain();
});

describe("样品界面维护面（真链路 rules :5214）", () => {
  fnTest(
    ["M06.F09.I01"],
    "列表渲染标题 + 编码/关联报告名称列 + 种子行穿透（shared 种子 sri-*）",
    { timeout: 45_000 },
    async () => {
      render(<SpecimenInterfaceList />);
      await waitFor(
        () => {
          expect(screen.getByText("样品界面")).toBeTruthy();
          expect(screen.getByRole("columnheader", { name: "编码" })).toBeTruthy();
          expect(screen.getByRole("columnheader", { name: "关联报告名称" })).toBeTruthy();
          expect(screen.getByText("sri-rebar-mech")).toBeTruthy();
          expect(screen.getAllByRole("row").length).toBeGreaterThan(1);
        },
        { timeout: 45_000 },
      );
      // 聚合列：种子链接 RN-102-1 → 主表名称「钢筋力学性能」（links 大页 + 主表映射）
      await waitFor(
        () => {
          expect(screen.getByText(/钢筋力学性能/)).toBeTruthy();
        },
        { timeout: 45_000 },
      );
    },
  );

  fnTest(
    ["M06.F09.I03"],
    "新建按钮开弹窗：编码/界面名称/描述字段齐备",
    { timeout: 45_000 },
    async () => {
      render(<SpecimenInterfaceList />);
      await waitFor(
        () => {
          expect(screen.getByText("样品界面")).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "新建样品界面" }));
      // 弹窗 h3 标题（与头部按钮同文案，取 heading role 区分）
      expect(await screen.findByRole("heading", { name: "新建样品界面" })).toBeTruthy();
      expect(screen.getByLabelText("编码")).toBeTruthy();
      expect(screen.getByLabelText("界面名称")).toBeTruthy();
      expect(screen.getByLabelText(/描述/)).toBeTruthy();
    },
  );

  fnTest(
    ["M06.F09.I03"],
    "新建样品界面弹窗标题栏可拖拽（编辑界面同款，标题栏 pointer 位移到面板）",
    { timeout: 45_000 },
    async () => {
      render(<SpecimenInterfaceList />);
      await waitFor(
        () => {
          expect(screen.getByText("样品界面")).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "新建样品界面" }));
      const dialog = await screen.findByRole("dialog");
      const panel = dialog.firstElementChild as HTMLElement;
      const header = screen.getByRole("heading", {
        name: "新建样品界面",
      }).parentElement as HTMLElement;
      fireEvent.pointerDown(header, { clientX: 50, clientY: 50, button: 0 });
      fireEvent.pointerMove(window, { clientX: 95, clientY: 85 });
      fireEvent.pointerUp(window, { clientX: 95, clientY: 85 });
      expect(panel.style.transform).toContain("translate(45px");
      expect(panel.style.transform).toContain("35px");
    },
  );

  fnTest(
    ["M06.F09.I04"],
    "行编辑按钮开弹窗（编辑态，操作列挂锚）",
    { timeout: 45_000 },
    async () => {
      render(<SpecimenInterfaceList />);
      await waitFor(
        () => {
          expect(screen.getByText("sri-rebar-mech")).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      const editBtn = await waitFor(
        () => {
          const btn = screen.getAllByRole("button", { name: /编辑/ })[0]!;
          expect(btn).toBeTruthy();
          return btn;
        },
        { timeout: 45_000 },
      );
      expect(editBtn.getAttribute("data-fn")).toBe("M06.F09.I04");
      const user = userEvent.setup();
      await user.click(editBtn);
      expect(await screen.findByText(/编辑样品界面/)).toBeTruthy();
    },
  );

  fnTest(
    ["M06.F09.I05"],
    "行删除按钮存在（删除保护：被关联时后端拒绝 → error 提示）",
    { timeout: 45_000 },
    async () => {
      render(<SpecimenInterfaceList />);
      await waitFor(
        () => {
          const del = screen.getAllByRole("button", { name: /删除/ })[0]!;
          expect(del.getAttribute("data-fn")).toBe("M06.F09.I05");
        },
        { timeout: 45_000 },
      );
    },
  );

  fnTest(
    ["M06.F09.I02"],
    "行预览按钮开预览弹窗：schema 驱动渲染面可见（Task 4 解禁接线）",
    { timeout: 45_000 },
    async () => {
      render(<SpecimenInterfaceList />);
      // 锚定种子行（config 有「质保单编号」input 字段），不依赖列表排序
      await waitFor(
        () => {
          expect(screen.getByText("sri-rebar-mech")).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      const row = screen.getByText("sri-rebar-mech").closest("tr")!;
      const btn = within(row).getByRole("button", { name: /预览/ });
      expect(btn.getAttribute("data-fn")).toBe("M06.F09.I02");
      const user = userEvent.setup();
      await user.click(btn);
      const dialog = await screen.findByRole("dialog");
      expect(dialog.getAttribute("aria-label")).toBe("样品界面预览");
      // 预览渲染面 = DynamicFormRenderer schema 卡：种子 config 的 input 字段
      // label 渲染为表单 label（通用采集卡回退面没有 schema 字段 label）
      await waitFor(
        () => {
          expect(screen.getByLabelText(/质保单编号/)).toBeTruthy();
        },
        { timeout: 45_000 },
      );
    },
  );

  fnTest(
    ["M06.F09.I06"],
    "编辑弹窗「关联报告名称」页签可达：种子关联行可见 + 移除按钮",
    { timeout: 45_000 },
    async () => {
      render(<SpecimenInterfaceList />);
      // 锚定种子行 sri-rebar-mech（名下有种子链接 RN-102-1），不依赖列表排序
      await waitFor(
        () => {
          expect(screen.getByText("sri-rebar-mech")).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      const row = screen.getByText("sri-rebar-mech").closest("tr")!;
      const user = userEvent.setup();
      await user.click(within(row).getByRole("button", { name: /编辑/ }));
      await waitFor(
        () => {
          expect(screen.getByRole("tab", { name: /关联报告名称/ })).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      await user.click(screen.getByRole("tab", { name: /关联报告名称/ }));
      // AssociationManager（aria-label = `{code} 关联报告名称`）渲染既有链接行
      await waitFor(
        () => {
          expect(screen.getByLabelText(/关联报告名称/)).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      await waitFor(
        () => {
          expect(screen.getAllByRole("button", { name: /移除/ }).length).toBeGreaterThan(
            0,
          );
        },
        { timeout: 45_000 },
      );
    },
  );
});
