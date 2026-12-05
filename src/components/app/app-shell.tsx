// AppShell — sidebar (left) + content (right) 业务页骨架（layout route）。
//
// nextjs 仓 app-shell.tsx 的镜像（Sprint 2 Batch 0），差异：
//   - 菜单从 lab 后端 /api/auth/menus 拉取（springboot 侧 saas 快照缓存；
//     2026-08-27 起 demo 兜底删除，miss 503 上抛错误，AppShell 由 ErrorBoundary 兜）
//   - 守卫：nextjs 在 (console)/layout.tsx 做 !token → /login；react 仓把
//     useRequireAuth 提升到这里（包 Outlet），22 条业务子路由不再各自守卫
//   - header 用户区（2026-11-18 用户裁定，2026-12-05 react 追平 nextjs 批）：
//     租户切换器 + 用户下拉 UserMenu（用户名收进触发器，登出收进菜单项）
// 内容是 <Outlet />（react-router layout route），切页只换 Outlet 子树，
// 侧栏稳定不重挂（等价 nextjs 把 AppShell 收敛到 route group layout）。

import React from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { SidebarNav, useBackendMenus } from "@/components/app/sidebar-nav";
import { APP_CODE, APP_NAME } from "@/components/app/menus";
import { BackendSwitcher } from "@/components/app/backend-switcher";
import { TenantSwitcher } from "@/components/app/tenant-switcher";
import { UserMenu } from "@/components/app/user-menu";
import { useAuth } from "@/state/auth-context";
import { useRequireAuth } from "@/state/require-auth";

// 菜单加载错误态（demo 兜底删除后，菜单拉不到 → 错误而非静态回退）。
function MenuLoadError({ error }: { error: Error }) {
  return (
    <aside
      className="w-64 shrink-0 border-r bg-white flex flex-col items-center justify-center p-6 text-center"
      data-testid="appshell-menu-error"
    >
      <h2 className="text-base font-semibold text-rose-700 mb-2">菜单加载失败</h2>
      <p
        className="text-xs text-slate-600 mb-4 break-all"
        data-testid="appshell-menu-error-msg"
      >
        {error.message}
      </p>
      <p className="text-xs text-slate-500">
        后端 /api/auth/menus miss（503 MENUS_UNAVAILABLE）；demo
        兜底已删除，请重登或联系管理员。
      </p>
    </aside>
  );
}

export class AppShellErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (this.state.error) {
      return <MenuLoadError error={this.state.error} />;
    }
    return this.props.children;
  }
}

export function AppShell() {
  const { state, logout } = useAuth();
  const { checking } = useRequireAuth();
  const navigate = useNavigate();
  // 菜单从 lab 后端 /api/auth/menus 拉：失败上抛（demo 兜底删除），由
  // AppShellErrorBoundary 渲染错误态而非静默回退静态树。
  const { data: backendMenus, loading: menusLoading } = useBackendMenus();

  if (checking) return null; // guard effect 已触发跳转，渲染空避免闪烁

  return (
    <div className="min-h-screen flex bg-slate-50">
      {menusLoading ? (
        <aside
          className="w-64 shrink-0 border-r bg-white flex items-center justify-center"
          data-testid="appshell-menu-loading"
        >
          <span className="text-xs text-slate-500">菜单加载中…</span>
        </aside>
      ) : (
        <SidebarNav
          menus={backendMenus ?? []}
          appCode={APP_CODE}
          appName={APP_NAME}
          footerExtras={<BackendSwitcher />}
        />
      )}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b flex items-center px-6 gap-4">
          <h1 className="text-base font-semibold" data-testid="appshell-app-name">
            {APP_NAME}
          </h1>
          <div className="ml-auto flex items-center gap-3 text-xs text-slate-500">
            {/* 用户区（2026-11-18 用户裁定，2026-12-05 react 追平 nextjs 批）：
                租户切换器 + 用户下拉 UserMenu——用户名收进触发器（M00.F01.I01），
                登出收进菜单项（M01.F05.I05）；原 displayName 平铺 span 与独立
                登出按钮（错挂 M01.F05.I04 刷新 token 行）退役 */}
            {state.kind === "authenticated" ? <TenantSwitcher /> : null}
            {state.kind === "authenticated" ? (
              <UserMenu
                user={state.value.user}
                onLogout={() => {
                  void logout();
                  void navigate("/login");
                }}
              />
            ) : null}
          </div>
        </header>
        <section className="flex-1 overflow-auto p-6">
          <Outlet />
        </section>
      </main>
    </div>
  );
}
