// 备注 Markdown + 公式渲染（1.B⑫ batch 3，镜像 lab-nextjs 正典 markdown-remark
// 「use client」摘除；2026-11-18 用户需求：备注里写 md 计算方法说明包括公式，
// 展示面渲染公式格式）。编辑面 textarea 保持原样（写 md 原文），展示面经此
// 组件接管：react-markdown + remark-math + rehype-katex，$...$ 行内 /
// $$...$$ 独立块。KaTeX CSS 走全局入口引入（main.tsx katex.min.css）。
import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

// remark-math 6 的块公式只认多行围栏形（$$ 独占行）——用户顺手写的单行
// $$f=1$$ 会被静默当普通文本（正典装机实测 2026-11-18）。此处把「整行以 $$ 起
// 且以 $$ 止」的单行形预归一成围栏形；真多行围栏与行内 $...$ 不受影响。
function normalizeBlockMath(text: string): string {
  return text.replace(/^\$\$(.+)\$\$$/gm, (_m, inner: string) => `$$\n${inner}\n$$`);
}

export const MarkdownRemark = memo(function MarkdownRemark({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <div className={className ?? "text-sm"}>
      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
        {normalizeBlockMath(text)}
      </ReactMarkdown>
    </div>
  );
});
