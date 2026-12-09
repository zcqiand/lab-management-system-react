// BackendSwitcher — 后端切换器（2026-09-23 用户裁定收窄 ADR-0014）。
//
// 镜像 lab-management-system-vue tests/app/backendSwitcher.dom.test.tsx：
//   1. 触发器 = ghost + Server 图标 + 活动 mode 字面，落侧栏 footer（深色底）
//   2. 点开 → 七后端候选全量渲染在 document.body（radix Portal 配方）
//   3. 活动后端候选高亮 bg-accent
//   4. 点其他后端 → 写覆盖 + 清本机会话 + 整页刷新
// 覆盖读写的纯函数语义在 tests/lib/backend-config.test.ts（node 档）锁。
// 1.C-4（2026-12-09 人裁）：真默认 nextjs；切换器只放登录界面（app-shell 撤挂、
// 登录页补挂 plain 变体）；下拉加宽 w-80。

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, beforeEach, expect, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BackendSwitcher } from "@/components/app/backend-switcher";
import { clearBackendOverride, setBackendOverride } from "@/api/backend-config";
import { TOKEN_STORAGE_KEYS } from "@/api/contracts";

const SEVEN_MODES = [
  "nextjs",
  "aspnetcore",
  "springboot",
  "rails",
  "fastapi",
  "laravel",
  "go",
] as const;

function bodyOption(mode: string): HTMLElement | null {
  // radix DropdownMenu.Portal → document.body
  return document.body.querySelector(
    `[data-testid="backend-option-${mode}"]`,
  ) as HTMLElement | null;
}

beforeEach(() => {
  cleanup();
  localStorage.clear();
  clearBackendOverride();
  document.body.innerHTML = "";
});

describe("BackendSwitcher（侧栏 footer 后端切换）", () => {
  it("触发器渲染活动 mode 字面（显式钉覆盖态，不赌 env）", async () => {
    setBackendOverride("springboot");
    render(<BackendSwitcher />);
    const trigger = screen.getByTestId("backend-switcher-trigger");
    expect(trigger.textContent).toContain("springboot");
  });

  it("点开 → 七栈候选全量渲染在 body，带 label + baseUrl", async () => {
    const user = userEvent.setup();
    render(<BackendSwitcher />);
    await user.click(screen.getByTestId("backend-switcher-trigger"));
    expect(bodyOption("nextjs")?.textContent).toContain("http://localhost:5201");
    expect(bodyOption("aspnetcore")?.textContent).toContain("http://localhost:5204");
    expect(bodyOption("springboot")?.textContent).toContain("http://localhost:5205");
    for (const mode of SEVEN_MODES) {
      expect(bodyOption(mode)).toBeTruthy();
    }
  });

  it("未选覆盖 → 触发器默认显示 nextjs（真默认，1.C-4）", () => {
    render(<BackendSwitcher />);
    expect(screen.getByTestId("backend-switcher-trigger").textContent).toContain(
      "nextjs",
    );
  });

  it("variant=plain → 浅色触发器样式（登录页卡片用，1.C-4 登录页补挂）", () => {
    render(<BackendSwitcher variant="plain" />);
    const trigger = screen.getByTestId("backend-switcher-trigger");
    expect(trigger.className).toContain("text-slate-700");
    expect(trigger.className).not.toContain("text-white/70");
  });

  it("挂载面：app-shell 内页无切换器，登录页有（1.C-4 只放登录界面）", () => {
    const appShellSrc = readFileSync(
      resolve(process.cwd(), "src/components/app/app-shell.tsx"),
      "utf8",
    );
    expect(appShellSrc).not.toContain("BackendSwitcher");
    const loginSrc = readFileSync(
      resolve(process.cwd(), "src/pages/LoginPage.tsx"),
      "utf8",
    );
    expect(loginSrc).toContain("BackendSwitcher");
  });

  it("活动后端候选高亮 bg-accent，其余 cursor-pointer", async () => {
    setBackendOverride("aspnetcore");
    const user = userEvent.setup();
    render(<BackendSwitcher />);
    await user.click(screen.getByTestId("backend-switcher-trigger"));
    expect(bodyOption("aspnetcore")?.className).toContain("bg-accent");
    expect(bodyOption("nextjs")?.className).toContain("cursor-pointer");
  });

  it("点其他后端 → 写覆盖 + 清本机会话（跨后端 token 不通用）+ 整页刷新", async () => {
    // 预置本机会话：切换后必须被清（陈旧 token 401 教训）
    localStorage.setItem(TOKEN_STORAGE_KEYS.accessToken, "stale-token");
    localStorage.setItem(TOKEN_STORAGE_KEYS.refreshToken, "stale-refresh");
    localStorage.setItem(TOKEN_STORAGE_KEYS.activeTenantId, "t-a");
    // jsdom 的 location.reload 不可 redefine → 整个 location 换桩
    const reload = vi.fn();
    vi.stubGlobal("location", { href: "http://localhost:5202/", reload });
    const user = userEvent.setup();
    render(<BackendSwitcher />);
    await user.click(screen.getByTestId("backend-switcher-trigger"));
    await user.click(bodyOption("springboot")!);
    expect(localStorage.getItem("lab.backend.override")).toBe("springboot");
    expect(localStorage.getItem(TOKEN_STORAGE_KEYS.accessToken)).toBeNull();
    expect(localStorage.getItem(TOKEN_STORAGE_KEYS.refreshToken)).toBeNull();
    expect(localStorage.getItem(TOKEN_STORAGE_KEYS.activeTenantId)).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
