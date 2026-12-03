// 弹窗最大化/恢复（2026-11-27 用户需求：所有对话框标题栏 X 左侧加最大化钮）。
// 最大化=面板满屏（调用方按 maximized 换 full 类）；最大化时丢弃拖拽位移
// （满屏面板带 translate 无意义，恢复后拖拽从头计）。
// 照搬 nextjs src/hooks/use-dialog-maximize.ts（2026-12-03 前端功能面对齐批 Task 3，
// 路径镜像 nextjs import 图谱；"use client" 指令随 vite 移植退役）。
import { useState } from "react";

export function useDialogMaximize(dragPanelStyle?: React.CSSProperties) {
  const [maximized, setMaximized] = useState(false);
  const toggleMaximize = () => setMaximized((v) => !v);
  const panelStyle = maximized ? {} : dragPanelStyle;
  return { maximized, toggleMaximize, panelStyle };
}
