# Construction Engineering Laboratory Management System · React Frontend

English | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [日本語](README.ja.md)

The React frontend of the construction engineering laboratory management system — mirrors the 26-page UI of the nextjs repo (Vite + shadcn/ui), frontend only.

This repo is the runnable companion project for Case 1 "Construction Engineering Laboratory Management System" (Chapters 34-38) of *React: From Basics to Real-World Projects* (Amazon eBook), and is the **source of truth** for the book's code blocks.

## Quick Start

```bash
npm install        # Install dependencies
npm test           # Full test suite (runs without keys / Docker / network)
npm run dev        # Local development (Vite)
npm run build      # Production build
```

The above covers this frontend repo only; to run the full business chain end to end, you also need to start the companion backend and database as described in each chapter (see Chapter 34).

## Features

- Mirrors the 26-page UI of lab-nextjs; does not implement `/api` routes (the backend is nextjs / springboot / aspnetcore)
- orval reads the OpenAPI spec from the shared repo and generates `src/api/endpoints/` (named axios functions)
- shadcn/ui + Tailwind v4 semantic tokens; env-driven single URL (ADR-0014)

## Tech Stack

| Technology | Version |
| :--- | :--- |
| React | ^19.2.0 |
| React Router DOM | ^7.9.0 |
| @tanstack/react-query | ^5.62.0 |
| orval (axios client) | ^7.21.0 |
| TypeScript | ^5.7.0 |
| Vite | ^8.2.1 |
| Vitest | ^4.0.0 |
| Tailwind CSS | ^4.3.0 |

> Dependency versions match the `version_lock` in `version-lock.json`; do not introduce libraries outside the lock.

## Companion Books and Chapter Mapping

> When this case repo is later connected to other books, add a new book subsection under this section.

### Book 1: *React: From Basics to Real-World Projects* (Amazon eBook)

- Book baseline: tag `v0.3.29-20260924` (frozen; code listings in the book are based on this)
- Book scope: Case 1 "Construction Engineering Laboratory Management System", covering Chapters 34-38

| Chapter | Topic | Corresponding Source Files |
| :--- | :--- | :--- |
| 34 | Case 1: Project kickoff and architecture design | `src/lib/env.ts`, `src/state/auth-context.tsx` |
| 35 | Case 1: Business module CRUD — contracts, sample receipts, and code tables | `src/features/contracts/ContractsList.tsx`, `src/features/receipts/ReceiptsList.tsx` |
| 36 | Case 1: Inspection capability configuration — specialties, parameters, standards, and report names | `src/features/inspection-capability/InspectionCapabilityList.tsx`, `src/features/inspection-capability/ParameterStandardLinkDialog.tsx` |
| 37 | Case 1: Process engine — the seven-stage pipeline from task assignment to archiving | `src/features/task-assignment/TaskAssignmentList.tsx`, `src/features/reports/ReportReviewPage.tsx` (Review/Approve/Issue/Archive four isomorphic pages) |
| 38 | Case 1: Testing and delivery | — |

### Book 2: *ASP.NET Core: From Basics to Real-World Projects*

- Book scope: xr-know-016; the Chapter 36 code blocks anchor to this repo via `source=`
- Companion version: `v0.3.29-20260924` (registry frozen tag; code is based on this)

| Chapter | Chapter Title | Corresponding Source Files |
| :--- | :--- | :--- |
| 36 | Frontend-backend collaboration: REST contracts and frontend integration | `orval.config.ts` + `src/api/endpoints` + `src/api/contracts.ts` |
## Quick Links

- [CLAUDE.md](CLAUDE.md) — development conventions and coding standards
- [Architecture](docs/ARCHITECTURE.md) — structure / boundaries / data flow / decisions
- [Function spec](docs/functions/function-tree.md) — function names, descriptions, and acceptance criteria
- [Future development plan](PLAN.md) — backlog and iteration direction
- [Changelog](CHANGELOG.md) — version history
