// App — react-router 路由入口（Sprint 2 Batch 0）。
//
// 结构：
//   /login                     公共页（SSO orchestrator，不带 AppShell；2026-08-18
//                              认证收口对齐 nextjs：砍表单+选租户页，登录委托 saas）
//   /                          AppShell（layout route，守卫在 AppShell 内层）+ 24 条业务子路由
//   *                          兜底 404
//
// Sprint 2 镜像策略：业务页逐批落地（Batch 1 码表 4 页 → Batch 2 流程线 →
// Batch 3 检测能力 → Batch 4 数据录入/报告/汇总）。未落地批次先挂
// EmptyState 占位（route 已占坑，侧栏点进去不 404）。

import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppShell } from "@/components/app/app-shell";
import { PageLoading } from "@/components/app/page-loading";
import { Toaster } from "@/components/ui/sonner";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { BadPathRedirect } from "@/components/app/bad-path-redirect";
import { Suspense, lazy } from "react";

// -- Batch 1：基础数据码表 4 页（真页面）---------------------------------------
const ModelsPage = lazy(() => import("@/pages/ModelsPage"));
const SpecificationsPage = lazy(() => import("@/pages/SpecificationsPage"));
const GradesPage = lazy(() => import("@/pages/GradesPage"));
const BrandsPage = lazy(() => import("@/pages/BrandsPage"));

// -- 业务页（Sprint 2 逐批替换为真页面 lazy import）---------------------------

// -- Batch 2A：合同 / 报告名称 / 参数界面（码表式页）-------------------------
const ContractsPage = lazy(() => import("@/pages/ContractsPage"));
const ReportNamesPage = lazy(() => import("@/pages/ReportNamesPage"));
const ParamInterfacesPage = lazy(() => import("@/pages/ParamInterfacesPage"));

// -- Batch 2B：流程线 3 页（真页面）-------------------------------------------
const ReceiptsPage = lazy(() => import("@/pages/ReceiptsPage"));
const ReceiptDetailPage = lazy(() => import("@/pages/ReceiptDetailPage"));
const TaskAssignmentPage = lazy(() => import("@/pages/TaskAssignmentPage"));
const DataEntryPage = lazy(() => import("@/pages/DataEntryPage"));

// -- Batch 2B-4：M06 检测能力 6 薄页（specialty/object/parameter/standard/
//    calculation-rule/technical-requirement）——多资源 1 共享组件 + 2 复合键页 ---
const SpecialtiesPage = lazy(() => import("@/pages/SpecialtiesPage"));
const ObjectsPage = lazy(() => import("@/pages/ObjectsPage"));
const StandardsPage = lazy(() => import("@/pages/StandardsPage"));
const ParametersPage = lazy(() => import("@/pages/ParametersPage"));
const CalculationMethodsPage = lazy(() => import("@/pages/CalculationMethodsPage"));
const TechnicalRequirementsPage = lazy(() => import("@/pages/TechnicalRequirementsPage"));
// -- 前端功能面对齐批 Task 3（2026-12-03）：M06.F09 样品界面维护（REQ-2026-042）---
const SpecimenInterfacesPage = lazy(() => import("@/pages/SpecimenInterfacesPage"));
// -- Batch 2B-3：报告 4 阶段（review/approval/issuance/archived）-------------------------
const ReportIssuePage = lazy(() => import("@/pages/ReportIssuePage"));
const ReportReviewPage = lazy(() => import("@/pages/ReportReviewPage"));
const ReportApprovePage = lazy(() => import("@/pages/ReportApprovePage"));
const ReportArchivePage = lazy(() => import("@/pages/ReportArchivePage"));

// -- Batch 2B-5：M05 报告汇总（Sprint 2 收尾）-----------------------------
const SummaryPage = lazy(() => import("@/pages/SummaryPage"));

function RouteSuspense({ children }: { children: React.ReactNode }) {
  // B6 加载态：切路由 chunk 加载期间显示页面级加载态（原 fallback=null 渲染空白）
  return <Suspense fallback={<PageLoading />}>{children}</Suspense>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          {/* V016 菜单路径对齐：saas 仪表盘 path=dashboard（m-lab-dash）。
              legacy 路径 `/` 保留，两路由同渲染 DashboardPage（SummaryList）。 */}
          <Route path="dashboard" element={<DashboardPage />} />
          {/* 基础数据（Batch 1：models/specifications/grades/brands） */}
          <Route
            path="models"
            element={
              <RouteSuspense>
                <ModelsPage />
              </RouteSuspense>
            }
          />
          <Route
            path="specifications"
            element={
              <RouteSuspense>
                <SpecificationsPage />
              </RouteSuspense>
            }
          />
          <Route
            path="grades"
            element={
              <RouteSuspense>
                <GradesPage />
              </RouteSuspense>
            }
          />
          <Route
            path="brands"
            element={
              <RouteSuspense>
                <BrandsPage />
              </RouteSuspense>
            }
          />
          {/* 基础数据（Batch 2/3：contracts / report-names / param-interfaces） */}
          <Route
            path="contracts"
            element={
              <RouteSuspense>
                <ContractsPage />
              </RouteSuspense>
            }
          />
          <Route
            path="report-names"
            element={
              <RouteSuspense>
                <ReportNamesPage />
              </RouteSuspense>
            }
          />
          <Route
            path="param-interfaces"
            element={
              <RouteSuspense>
                <ParamInterfacesPage />
              </RouteSuspense>
            }
          />
          {/* 试验过程（Batch 2） */}
          <Route
            path="receipts"
            element={
              <RouteSuspense>
                <ReceiptsPage />
              </RouteSuspense>
            }
          />
          <Route
            path="receipts/:id"
            element={
              <RouteSuspense>
                <ReceiptDetailPage />
              </RouteSuspense>
            }
          />
          <Route
            path="task-assignment"
            element={
              <RouteSuspense>
                <TaskAssignmentPage />
              </RouteSuspense>
            }
          />
          <Route
            path="data-entry"
            element={
              <RouteSuspense>
                <DataEntryPage />
              </RouteSuspense>
            }
          />
          {/* 检测能力（Batch 4：M06.F01-F06 6 薄页） */}
          <Route
            path="inspection-specialties"
            element={
              <RouteSuspense>
                <SpecialtiesPage />
              </RouteSuspense>
            }
          />
          <Route
            path="inspection-standards"
            element={
              <RouteSuspense>
                <StandardsPage />
              </RouteSuspense>
            }
          />
          <Route
            path="inspection-parameters"
            element={
              <RouteSuspense>
                <ParametersPage />
              </RouteSuspense>
            }
          />
          <Route
            path="inspection-objects"
            element={
              <RouteSuspense>
                <ObjectsPage />
              </RouteSuspense>
            }
          />
          <Route
            path="inspection-technical-requirements"
            element={
              <RouteSuspense>
                <TechnicalRequirementsPage />
              </RouteSuspense>
            }
          />
          <Route
            path="inspection-calculation-methods"
            element={
              <RouteSuspense>
                <CalculationMethodsPage />
              </RouteSuspense>
            }
          />
          {/* V016 菜单路径对齐：saas 计算方法 path=inspection-calculation-rules
              （m-calc-rules）。legacy 路径 `inspection-calculation-methods` 保留。 */}
          <Route
            path="inspection-calculation-rules"
            element={
              <RouteSuspense>
                <CalculationMethodsPage />
              </RouteSuspense>
            }
          />
          {/* M06.F09 样品界面维护（REQ-2026-042，前端功能面对齐批 Task 3） */}
          <Route
            path="specimen-interfaces"
            element={
              <RouteSuspense>
                <SpecimenInterfacesPage />
              </RouteSuspense>
            }
          />
          {/* 报告 + 统计（Batch 4） */}
          <Route
            path="report-issue"
            element={
              <RouteSuspense>
                <ReportIssuePage />
              </RouteSuspense>
            }
          />
          <Route
            path="report-review"
            element={
              <RouteSuspense>
                <ReportReviewPage />
              </RouteSuspense>
            }
          />
          <Route
            path="report-approve"
            element={
              <RouteSuspense>
                <ReportApprovePage />
              </RouteSuspense>
            }
          />
          <Route
            path="report-archive"
            element={
              <RouteSuspense>
                <ReportArchivePage />
              </RouteSuspense>
            }
          />
          <Route
            path="summary"
            element={
              <RouteSuspense>
                <SummaryPage />
              </RouteSuspense>
            }
          />
        </Route>
        <Route path="*" element={<BadPathRedirect />} />
      </Routes>
      {/* 2026-12-05 人裁 UX 缺口修复随批挂载（镜像 nextjs app/layout.tsx 的
          <Toaster /> 全局挂载）：保存/删除/取消失败 toast 反馈依赖；此前本仓
          Toaster 未挂载，sonner 全仓不可用（tenant-switcher 注记同批翻真）。 */}
      <Toaster />
    </BrowserRouter>
  );
}
