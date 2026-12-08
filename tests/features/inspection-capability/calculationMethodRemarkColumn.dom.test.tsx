// 计算方法列表「说明」列（1.B⑫ batch 3，镜像 lab-nextjs 5897007 正典）：
// 备注 Markdown 以预览内容上列（MarkdownRemark 行内公式渲染，同编辑弹窗预览面）
// ——翻案 2026-11-18「列表不挂备注列」裁（用户原话为据）。挂页面既有数据锚
// M06.F05.I01，不新造树 ID。
// 真链路基座同文件头注释；种子 120 条计算方法全部带 remark，其中 102 条含
// $...$ 行内公式——KaTeX 渲染成功的判据 = .katex 节点出现（纯文本透传实现必无）。
import { describe, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { fnTest } from "../../fn";
import { installRealChain } from "../../helpers/real-chain";
import { CalculationMethodList } from "@/features/inspection-capability/CalculationMethodList";

vi.setConfig({ testTimeout: 120_000 });

beforeEach(() => {
  installRealChain();
});

describe("计算方法说明列（Markdown + 公式渲染）", () => {
  fnTest(
    ["M06.F05.I01"],
    "备注列改名说明且公式经 KaTeX 渲染非纯文本透传（真库种子穿透）",
    { timeout: 120_000 },
    async () => {
      render(<CalculationMethodList />);
      await waitFor(
        () => {
          expect(screen.getByText("计算方法维护")).toBeTruthy();
        },
        { timeout: 45_000 },
      );
      // 表头「说明」（原「备注」改名；getByText 全等匹配，长 remark 文本不撞）
      expect(screen.getByText("说明")).toBeTruthy();
      // 行内公式渲染为 KaTeX（红基线：现实现 remark 纯文本透传，无 .katex 节点）
      // 种子 102/120 行含 $...$ 公式，列表多行可见时该判据与首行内容无关
      await waitFor(
        () => {
          expect(document.querySelector(".katex")).toBeTruthy();
        },
        { timeout: 45_000 },
      );
    },
  );
});
