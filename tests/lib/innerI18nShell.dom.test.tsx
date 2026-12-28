// 六语内页波 R-A（2026-12-27，Phase 1 UI chrome）：壳层/共享组件词条与接线。
// 工程设施测试（不挂功能 ID）：默认 zh-CN 保持既有字面量；切 en 后即时重译。
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DEFAULT_LOCALE, setLocale, t } from "@/i18n";
import { ConfirmModal } from "@/components/ConfirmModal";
import { PaginationBar } from "@/components/app/pagination-bar";
import { DataTable } from "@/components/app/data-table";
import { DialogHeaderActions } from "@/components/app/dialog-header-actions";
import { PageLoading } from "@/components/app/page-loading";
import { InlineLoading } from "@/components/app/inline-loading";

beforeEach(() => {
  cleanup();
  setLocale(DEFAULT_LOCALE);
});

afterEach(() => {
  cleanup();
  setLocale(DEFAULT_LOCALE);
});

describe("六语内页波 R-A：词目录", () => {
  it("common/shell 键 zh-CN 原字面量且 en 可用", () => {
    expect(t("common.confirm")).toBe("确认");
    expect(t("common.cancel")).toBe("取消");
    expect(t("common.processing")).toBe("处理中...");
    expect(t("common.loading")).toBe("加载中…");
    expect(t("common.loadingDots")).toBe("加载中...");
    expect(t("common.close")).toBe("关闭");
    expect(t("common.noData")).toBe("暂无数据");
    expect(t("common.previousPage")).toBe("上一页");
    expect(t("common.nextPage")).toBe("下一页");
    expect(t("common.refreshData")).toBe("刷新数据");
    expect(t("common.restore")).toBe("恢复");
    expect(t("common.maximize")).toBe("最大化");
    expect(t("common.print")).toBe("打印");
    expect(t("common.pageNotFound")).toBe("页面不存在");
    expect(t("common.totalCountSep", { total: 5 })).toBe("共 5 条 · ");
    expect(t("common.pageOf", { page: 1, totalPages: 3 })).toBe("第 1 / 3 页");

    expect(t("shell.menuLoadError.title")).toBe("菜单加载失败");
    expect(t("shell.menuLoading")).toBe("菜单加载中…");
    expect(t("shell.logout")).toBe("登出");
    expect(t("sidebar.mainNav")).toBe("主导航");
    expect(t("sidebar.menuTree")).toBe("菜单树");
    expect(t("sidebar.expandMenu")).toBe("展开菜单");
    expect(t("sidebar.collapseMenu")).toBe("收起菜单");
    expect(t("sidebar.menuLoading")).toBe("（菜单加载中）");
    expect(t("sidebar.noMenus")).toBe("（无菜单）");
    expect(t("sidebar.groupTitle", { name: "总览", count: 3 })).toBe("总览 · 3 项");
    expect(t("sidebar.expandGroup", { name: "总览" })).toBe("展开「总览」");
    expect(t("sidebar.collapseGroup", { name: "总览" })).toBe("收起「总览」");
    expect(t("tenant.notFound")).toBe("该租户不存在或你不是其成员");
    expect(t("tenant.switchFailed", { message: "boom" })).toBe("切换失败：boom");
    expect(t("tenant.select")).toBe("选择租户");
    expect(t("tenant.switch")).toBe("切换租户");

    setLocale("en");
    expect(t("common.confirm")).toBe("Confirm");
    expect(t("common.cancel")).toBe("Cancel");
    expect(t("common.noData")).toBe("No data");
    expect(t("common.previousPage")).toBe("Previous");
    expect(t("common.nextPage")).toBe("Next");
    expect(t("common.refreshData")).toBe("Refresh data");
    expect(t("common.pageOf", { page: 1, totalPages: 3 })).toBe("Page 1 / 3");
    expect(t("shell.menuLoadError.title")).toBe("Failed to load menu");
    expect(t("shell.logout")).toBe("Sign out");
    expect(t("sidebar.mainNav")).toBe("Main navigation");
    expect(t("sidebar.expandGroup", { name: "Overview" })).toBe('Expand "Overview"');
    expect(t("tenant.select")).toBe("Select tenant");
    expect(t("tenant.notFound")).toBe(
      "This tenant does not exist or you are not a member",
    );
    expect(t("common.pageNotFound")).toBe("Page not found");
  });
});

describe("六语内页波 R-A：组件", () => {
  it("zh-CN 默认面保持既有字面量（PaginationBar/ConfirmModal/DataTable）", () => {
    render(<PaginationBar page={1} totalPages={3} total={12} onPageChange={vi.fn()} />);
    expect(screen.getByText("共 12 条 · 第 1 / 3 页")).toBeTruthy();
    expect(screen.getByRole("button", { name: "上一页" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "下一页" })).toBeTruthy();
    cleanup();

    render(
      <ConfirmModal
        open
        title="删除"
        message="确认？"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "确认" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "取消" })).toBeTruthy();
    cleanup();

    render(
      <DataTable
        columns={[{ header: "列", cell: (r: string) => r }]}
        data={[]}
        rowKey={(r) => r}
      />,
    );
    expect(screen.getByText("暂无数据")).toBeTruthy();
  });

  it("en 下共享组件走六语目录", () => {
    setLocale("en");
    render(<PaginationBar page={2} totalPages={3} total={12} onPageChange={vi.fn()} />);
    expect(screen.getByText("Total 12 · Page 2 / 3")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Previous" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
    cleanup();

    render(
      <ConfirmModal
        open
        title="Delete"
        message="Sure?"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Confirm" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    cleanup();

    render(
      <DataTable
        columns={[{ header: "Col", cell: (r: string) => r }]}
        data={[]}
        rowKey={(r) => r}
      />,
    );
    expect(screen.getByText("No data")).toBeTruthy();
    cleanup();

    render(
      <DialogHeaderActions
        onClose={vi.fn()}
        maximized={false}
        onToggleMaximize={vi.fn()}
        onRefresh={vi.fn()}
        onPrint={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Refresh data" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Maximize" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Print" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
    cleanup();

    render(<PageLoading />);
    expect(screen.getByText("Loading…")).toBeTruthy();
    cleanup();

    render(<InlineLoading />);
    expect(screen.getByText("Loading...")).toBeTruthy();
  });
});
