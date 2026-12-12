# 建築エンジニアリング実験室管理システム · React フロントエンド

[English](README.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | 日本語

建築エンジニアリング実験室管理システムの React フロントエンド —— nextjs リポジトリの 26 ページ UI をミラーリング（Vite + shadcn/ui）、フロントエンド専用です。

本リポジトリは『React 基礎から実プロジェクトまで』（Amazon 電子書籍）のケース 1「建築エンジニアリング実験室管理システム」（第 34〜38 章）の実行可能な配套プロジェクトであり、書籍コードブロックの **source of truth** です。

## クイックスタート

```bash
npm install        # 依存関係のインストール
npm test           # 全量テスト（キーなし / Docker なし / オフラインで実行可）
npm run dev        # ローカル開発（Vite）
npm run build      # 本番ビルド
```

上記はフロントエンド本リポジトリの内容です。ビジネスチェーン全体を通しで動かすには、各章の説明に従って配套バックエンドとデータベースも起動する必要があります（第 34 章参照）。

## 機能特性

- lab-nextjs の 26 ページ UI をミラーリング。`/api` route は実装しない（バックエンドは nextjs / springboot / aspnetcore）
- orval が shared リポジトリの OpenAPI を読み込み `src/api/endpoints/` を生成（axios の名前付き関数）
- shadcn/ui + Tailwind v4 のセマンティックトークン。env 駆動の単一 URL（ADR-0014）

## 技術スタック

| 技術 | バージョン |
| :--- | :--- |
| React | ^19.2.0 |
| React Router DOM | ^7.9.0 |
| @tanstack/react-query | ^5.62.0 |
| orval（axios client） | ^7.21.0 |
| TypeScript | ^5.7.0 |
| Vite | ^8.2.1 |
| Vitest | ^4.0.0 |
| Tailwind CSS | ^4.3.0 |

> 依存バージョンは `version-lock.json` の `version_lock` と一致しており、lock 外のライブラリは導入しません。

## 配套書籍および章マッピング

> 同一ケースリポジトリが今後他の書籍に接続される場合は、本セクションの下に書籍サブセクションを追加します。

### 書籍 1『React 基礎から実プロジェクトまで』（Amazon 電子書籍）

- 書籍ベースライン：タグ `v0.3.29-20260924`（フリーズ済み。本文のコードリストはこれを基準とする）
- 書籍での位置づけ：ケース 1「建築エンジニアリング実験室管理システム」、第 34〜38 章をカバー

| 章 | テーマ | 対応ソースファイル |
| :--- | :--- | :--- |
| 34 | ケース 1：プロジェクト立ち上げとアーキテクチャ設計 | `src/lib/env.ts`、`src/state/auth-context.tsx` |
| 35 | ケース 1：業務モジュール CRUD —— 契約・受領伝票・コード辞書 | `src/features/contracts/ContractsList.tsx`、`src/features/receipts/ReceiptsList.tsx` |
| 36 | ケース 1：検査能力設定 —— 専門・パラメータ・規格と報告書名 | `src/features/inspection-capability/InspectionCapabilityList.tsx`、`src/features/inspection-capability/ParameterStandardLinkDialog.tsx` |
| 37 | ケース 1：プロセスエンジン —— タスク割り当てからアーカイブまでの 7 段階パイプライン | `src/features/task-assignment/TaskAssignmentList.tsx`、`src/features/reports/ReportReviewPage.tsx`（Review/Approve/Issue/Archive の 4 同型ページ） |
| 38 | ケース 1：テストと納品 | — |

### 書籍 2『ASP.NET Core 基礎から実プロジェクトまで』

- 書籍での位置づけ：xr-know-016、第 36 章本文コードブロックは本リポジトリの `source=` アンカーに紐付け
- 配套バージョン：`v0.3.29-20260924`（registry フリーズタグ。コードはこれを基準とする）

| 章 | 章題 | 対応ソースファイル |
| :--- | :--- | :--- |
| 36 | フロントエンド・バックエンド連携：REST 契約とフロントエンド接続 | `orval.config.ts` + `src/api/endpoints` + `src/api/contracts.ts` |
## クイックリンク

- [CLAUDE.md](CLAUDE.md) —— 開発規約とコーディング規範
- [システムアーキテクチャ](docs/ARCHITECTURE.md) —— 構造 / 境界 / データフロー / 意思決定
- [機能仕様](docs/functions/function-tree.md) —— 機能名・説明・受入基準
- [今後の開発計画](PLAN.md) —— TODO とイテレーション方針
- [更新履歴](CHANGELOG.md) —— バージョン変更記録
