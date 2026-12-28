// BackendSwitcher — 后端运行时切换器（msw 仓 2026-09-17 已删）。
//
// 2026-09-23 用户裁定收窄 ADR-0014：恢复后端切换器（BackendBadge 退役），
// dev/书稿演示需要在一套前端下对比真后端。镜像 lab-management-system-vue
// BackendSwitcher.vue，原落位在侧栏 footer（深色底，trigger 用 ghost + white/70 适配）。
//
// 切换语义（backend-config.ts）：写 localStorage 覆盖 → 清本机会话
//（跨后端 token 不通用，陈旧 token 401）→ 整页刷新拉新后端数据。
//
// 1.C-4（2026-12-09 人裁）：真默认 nextjs（DEFAULT_BACKEND_KEY 归一）；切换器
// 只放登录界面（app-shell 撤挂、登录页补挂 plain 变体）；下拉加宽 w-80。
// variant="sidebar"（默认）：深色侧边栏底白字样式；
// variant="plain"：浅色背景（登录页卡片）用 slate 样式。

import { useState } from "react";
import { ChevronsUpDown, Server } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  knownBackendsFor,
  getActiveBackend,
  setBackendOverride,
  type BackendMode,
} from "@/api/backend-config";
import { clearPersistedSession } from "@/state/auth-context";
import { t } from "@/i18n";

export function BackendSwitcher({
  variant = "sidebar",
}: {
  variant?: "sidebar" | "plain";
}) {
  // 挂载时读一次即可：整页刷新是切换的唯一出口，不存在运行中变位。
  // 候选表按构建档取（2026-12-04 人裁：prod 构建显示家族域名，禁 localhost）
  const [backends] = useState(() => knownBackendsFor(import.meta.env.PROD === true));
  const [active] = useState(() => getActiveBackend());
  const [switching, setSwitching] = useState(false);

  function onPick(mode: BackendMode): void {
    if (mode === active.mode || switching) return;
    setSwitching(true);
    setBackendOverride(mode);
    clearPersistedSession();
    window.location.reload();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "w-full justify-start gap-2 px-2 text-xs",
            variant === "sidebar"
              ? "text-white/70 hover:bg-white/10 hover:text-white"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
          )}
          data-testid="backend-switcher-trigger"
          title={t("backend.currentTitle", {
            label: active.label,
            baseUrl: active.baseUrl,
          })}
        >
          <Server className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate font-mono">{active.mode}</span>
          <ChevronsUpDown className="ml-auto h-3 w-3 shrink-0 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="start" className="w-80">
        <DropdownMenuLabel>{t("backend.switch")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {backends.map((b) => (
          <DropdownMenuItem
            key={b.mode}
            data-testid={`backend-option-${b.mode}`}
            className={cn(b.mode === active.mode ? "bg-accent" : "cursor-pointer")}
            onSelect={() => onPick(b.mode)}
          >
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{b.label}</span>
              <span className="truncate font-mono text-xs text-slate-500">
                {b.baseUrl}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
