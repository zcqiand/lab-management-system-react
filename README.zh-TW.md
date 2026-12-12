# 建築工程實驗室管理系統 · React 前端

[English](README.md) | [简体中文](README.zh-CN.md) | 繁體中文 | [日本語](README.ja.md)

建築工程實驗室管理系統的 React 前端 —— 映象 nextjs 倉 26 頁 UI（Vite + shadcn/ui），前端 only。

本倉為《React從入門到專案實踐》（亞馬遜電子書）案例一「建築工程實驗室管理系統」（第 34-38 章）的可執行配套工程，是書稿程式碼塊的 **source of truth**。

## 快速開始

```bash
npm install        # 安装依赖
npm test           # 全量测试（无 Key / 无 Docker / 无网可跑）
npm run dev        # 本地开发（Vite）
npm run build      # 生产构建
```

以上為前端本倉；完整跑通業務鏈路還需按各章說明啟動配套後端與資料庫（見第 34 章）。

## 功能特性

- 映象 lab-nextjs 26 頁 UI；不實現 `/api` route（後端走 nextjs / springboot / aspnetcore）
- orval 讀 shared 倉 OpenAPI 生成 `src/api/endpoints/`（axios 具名函式）
- shadcn/ui + Tailwind v4 語義 token；env 驅動單 URL（ADR-0014）

## 技術棧

| 技術 | 版本 |
| :--- | :--- |
| React | ^19.2.0 |
| React Router DOM | ^7.9.0 |
| @tanstack/react-query | ^5.62.0 |
| orval（axios client） | ^7.21.0 |
| TypeScript | ^5.7.0 |
| Vite | ^8.2.1 |
| Vitest | ^4.0.0 |
| Tailwind CSS | ^4.3.0 |

> 依賴版本與 `version-lock.json` 的 `version_lock` 一致，不引入 lock 外的庫。

## 配套書籍及章節對映

> 同一案例倉後續接入其他書籍時，在此節下新增書籍小節。

### 書一《React從入門到專案實踐》（亞馬遜電子書）

- 書稿基線：tag `v0.3.29-20260924`（凍結，正文程式碼清單以此為準）
- 書稿定位：案例一「建築工程實驗室管理系統」，覆蓋第 34-38 章

| 章 | 主題 | 對應原始檔 |
| :--- | :--- | :--- |
| 34 | 案例一：專案立項與架構設計 | `src/lib/env.ts`、`src/state/auth-context.tsx` |
| 35 | 案例一：業務模組 CRUD——合同、接樣單與碼錶字典 | `src/features/contracts/ContractsList.tsx`、`src/features/receipts/ReceiptsList.tsx` |
| 36 | 案例一：檢測能力設定——專項、引數、標準與報告名稱 | `src/features/inspection-capability/InspectionCapabilityList.tsx`、`src/features/inspection-capability/ParameterStandardLinkDialog.tsx` |
| 37 | 案例一：流程引擎——從任務分配到歸檔的七階段流水線 | `src/features/task-assignment/TaskAssignmentList.tsx`、`src/features/reports/ReportReviewPage.tsx`（Review/Approve/Issue/Archive 四頁同構） |
| 38 | 案例一：測試與交付 | — |

### 書二《ASP.NET Core 從入門到專案實踐》

- 書稿定位：xr-know-016，第 36 章正文程式碼塊掛本倉 `source=` 錨點
- 配套版本：`v0.3.29-20260924`（registry 凍結 tag，程式碼以此為準）

| 章 | 章題 | 對應原始檔 |
| :--- | :--- | :--- |
| 36 | 前後端協作：REST 契約與前端對接 | `orval.config.ts` + `src/api/endpoints` + `src/api/contracts.ts` |
## 快速連結

- [CLAUDE.md](CLAUDE.md) — 開發約定與編碼規範
- [系統架構.md](docs/ARCHITECTURE.md) — 結構 / 邊界 / 資料流 / 決策
- [功能規格.md](docs/functions/function-tree.md) — 功能名稱、描述與驗收標準
- [未來開發計劃](PLAN.md) — 待辦與迭代方向
- [更新日誌](CHANGELOG.md) — 版本變更記錄
