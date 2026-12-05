// M00.F01 顶栏会话信息 / M00.F02 租户切换 — 镜像 nextjs
// tests/components/header-session.dom.test.tsx 语义（2026-11-18 用户裁定：
// 用户名裸文本/独立登出按钮改 UserMenu 下拉，登出收进菜单项；2026-12-05
// react 追平批）。
//
// 源码级 fnTest（house style，data-fn 标记断言；本文件前身为 2026-09-23
// 空串回退 DOM 回归锁——该锁现挂 UserMenu 的 || 链源断言上，DOM 渲染面由
// require-auth.dom.test 同款链路覆盖，此处不重复）：
//   - M00.F01.I01：UserMenu 触发器挂 user-display-name（displayName 来自
//     /api/auth/me hydrate，|| 兜空串）
//   - M00.F02.I01：TenantSwitcher 挂 data-fn + 走 switchTenant
//   - M01.F05.I05：登出收进菜单项（原独立登出按钮 M01.F05.I04 刷新 token
//     行退役）
// 请求链行为由 require-auth.dom / m98-wiring（switch-tenant 真 JWT）分层
// 锁死，此处不重复。
import { describe, expect, it } from "vitest";
import { fnTest } from "./fn";

function readSrc(rel: string): Promise<string> {
  return import("node:fs").then((fs) =>
    import("node:path").then((path) =>
      fs.readFileSync(path.resolve(process.cwd(), rel), "utf8"),
    ),
  );
}

describe("M00 顶栏会话信息与租户切换（镜像 nextjs header-session）", () => {
  fnTest(
    ["M00.F01.I01"],
    "AppShell 渲染 UserMenu（触发器挂 user-display-name，displayName hydrate）",
    async () => {
      const shell = await readSrc("src/components/app/app-shell.tsx");
      // \b 而非尾随空格：prettier 折行 <UserMenu\n user=… 形（nextjs 单行）
      expect(shell).toMatch(/<UserMenu\b/);
      expect(shell).toMatch(/logout/);
      const um = await readSrc("src/components/app/user-menu.tsx");
      expect(um).toMatch(/data-testid="user-display-name"/);
      expect(um).toMatch(/data-fn="M00\.F01\.I01"/);
      expect(um).toMatch(/user\?\.displayName \|\| user\?\.username/);
      // 数据源：auth-context 挂 authGetCurrentUser（GET /api/auth/me）hydrate
      const ctx = await readSrc("src/state/auth-context.tsx");
      expect(ctx).toMatch(/authGetCurrentUser/);
    },
  );

  fnTest(
    ["M00.F01.I01"],
    "SSO 真后端 displayName 为空串时回退 username 渲染（空串回退回归锁）",
    async () => {
      // 2026-09-23 现场：saas sys_user 无显示名列 → /me 不带 displayName →
      // aspnetcore SsoCallback Upsert 存 "" → ?? 对空串不回退 → 顶栏用户名
      // 空白。链路必须用 ||（displayName 空串 → username → 占位）。
      const um = await readSrc("src/components/app/user-menu.tsx");
      expect(um).toMatch(/user\?\.displayName \|\| user\?\.username/);
      // 同款写库陷阱：receivedBy 是收样单落库字段，空串会污染数据面
      const modal = await readSrc("src/features/receipts/ReceiptFormModal.tsx");
      expect(modal).toMatch(/currentUser\?\.displayName \|\| currentUser\?\.username/);
    },
  );

  fnTest(
    ["M00.F02.I01"],
    "TenantSwitcher 挂 data-fn + 登出左侧渲染 + switchTenant 换 token",
    async () => {
      const switcher = await readSrc("src/components/app/tenant-switcher.tsx");
      expect(switcher).toMatch(/data-fn="M00\.F02\.I01"/);
      expect(switcher).toMatch(/data-testid="tenant-switcher"/);
      expect(switcher).toMatch(/switchTenant/);
      // 上下文：switchTenant 走 authSwitchTenant（POST /api/auth/switch-tenant）
      const ctx = await readSrc("src/state/auth-context.tsx");
      expect(ctx).toMatch(/authSwitchTenant/);
      // 接线：AppShell 在 UserMenu 旁渲染 TenantSwitcher
      const shell = await readSrc("src/components/app/app-shell.tsx");
      expect(shell).toMatch(/<TenantSwitcher \/>/);
    },
  );

  // 用户菜单触发器形状（2026-11-18 用户裁定：下拉按钮，登出收进菜单；
  // 形状照 saas nextjs user-menu 同款——图标+用户名+chevron，outline chip）。
  it("用户菜单：outline 触发器 + chevron，登出收进菜单项（M01.F05.I05）", async () => {
    const um = await readSrc("src/components/app/user-menu.tsx");
    expect(um).toMatch(/variant="outline"/);
    expect(um).toMatch(/ChevronsUpDown/);
    expect(um).toMatch(/UserCircle2/);
    expect(um).toMatch(/DropdownMenuItem/);
    expect(um).toMatch(/data-testid="user-menu-logout"/);
    expect(um).toMatch(/data-fn="M01\.F05\.I05"/);
    // 旧形状退役：独立登出按钮不再出现在 AppShell
    const shell = await readSrc("src/components/app/app-shell.tsx");
    expect(shell).not.toMatch(/data-testid="logout-button"/);
  });
});
