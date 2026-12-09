// 后端配置：env 缺省 + localStorage 覆盖的运行时后端选择。
//
// ADR-0014（2026-09）曾把 4-backend 运行时切换塌缩成 env 单 URL（BackendBadge
// 仅诊断显示）。2026-09-23 用户裁定收窄该决策：侧栏底部恢复后端切换器
//（BackendSwitcher），dev/书稿演示需要在一套前端下对比三个真后端。
// 镜像 lab-management-system-vue src/api/backend-config.ts（同日同裁定）。
//
// 语义：
//   - KNOWN_BACKENDS 是唯一合法后端集合（msw 仓 2026-09-17 已删，不在列）；
//   - 覆盖持久化在 localStorage（lab.backend.override = mode），读不到/非法时
//     回落 env（VITE_API_BASE_URL / VITE_API_MODE）——env 仍是部署期权威缺省；
//   - 切换由 BackendSwitcher 负责：写覆盖 + 清本机会话（跨后端 token 不通用，
//     陈旧 token 会 401）+ 整页刷新，见 state/auth-context.tsx clearPersistedSession。
//
// 读取必须惰性 + try/catch：本模块被 node 测试环境（无 window）与浏览器共用。

import { env } from "@/lib/env";

export type BackendMode =
  "nextjs" | "aspnetcore" | "springboot" | "rails" | "fastapi" | "laravel" | "go";

export interface BackendEntry {
  mode: BackendMode;
  label: string;
  baseUrl: string;
}

/**
 * 家族全契约管理面七栈（2026-12-04 人裁扩容，原三栈）。
 * 入列判据：CT TARGETS 注册的全契约管理后端 + prod 域名探活通过
 * （/api/summary 401 + CORS 回显 lab-react，2026-12-04 实测）。
 * 不入列（挂账）：kotlin/ktor（/api/samples 等契约端点 404，未实现全契约面）、
 * django（CT 注册但骨架未进 deploy 链，无 prod 域名）、rules（五域规则服务
 * 非整站后端）、print（独立渲染器，无家族登录端点）。
 * dev 端口 SSOT：multi-repo-family.md §6，5200 段 = lab；
 * prod 域名 SSOT：家族档案 lab.md（lab-<stack>.xiangru.uk）。
 */
const BACKEND_LABELS: Record<BackendMode, string> = {
  nextjs: "Next.js API",
  aspnetcore: "ASP.NET Core",
  springboot: "Spring Boot",
  rails: "Rails API",
  fastapi: "FastAPI",
  laravel: "Laravel",
  go: "Go API",
};

/** dev 表（localhost + 5200 段端口） */
export const KNOWN_BACKENDS: BackendEntry[] = (
  [
    ["nextjs", 5201],
    ["aspnetcore", 5204],
    ["springboot", 5205],
    ["rails", 5206],
    ["fastapi", 5207],
    ["laravel", 5210],
    ["go", 5211],
  ] as const
).map(([mode, port]) => ({
  mode,
  label: BACKEND_LABELS[mode],
  baseUrl: `http://localhost:${port}`,
}));

/** prod 表（家族域名，2026-12-04 人裁：prod 切换器禁 localhost） */
const PROD_BACKENDS: BackendEntry[] = KNOWN_BACKENDS.map((b) => ({
  mode: b.mode,
  label: b.label,
  baseUrl: `https://lab-${b.mode}.xiangru.uk`,
}));

/** prod 构建走域名表，dev/测试走 localhost 表（纯函数，node 档直测） */
export function knownBackendsFor(isProd: boolean): BackendEntry[] {
  return isProd ? PROD_BACKENDS : KNOWN_BACKENDS;
}

function isProdBuild(): boolean {
  try {
    return import.meta.env?.PROD === true;
  } catch {
    return false;
  }
}

const OVERRIDE_KEY = "lab.backend.override";

/** 真默认后端（2026-12-09 人裁 1.C-4）：浏览器无覆盖/无效覆盖一律归一到它
 *  （dev 表 localhost:5201 / prod 表 lab-nextjs.xiangru.uk）；SSR 保持 env 派生。 */
export const DEFAULT_BACKEND_KEY: BackendMode = "nextjs";

function readOverride(): BackendMode | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(OVERRIDE_KEY);
    if (!raw) return null;
    return raw in BACKEND_LABELS ? (raw as BackendMode) : null;
  } catch {
    return null;
  }
}

/** 当前活动后端：localStorage 覆盖（运行时切后端）优先；浏览器无覆盖/无效覆盖
 *  归一真默认 nextjs（1.C-4，2026-12-09 人裁，prod 跨源家族域名）；SSR（无
 *  window）保持 env 派生——服务端取数语义不归一。
 *  2026-09-25 修复：删除 KNOWN_BACKENDS localhost 兜底 —— prod 命中会让 bundle
 *  永远指向 localhost，跨公网 fetch 必然失败。修正后：SSR 档无 override → env.apiBaseUrl。
 *  2026-12-04 人裁扩容：override 命中按 prod/dev 构建选表（knownBackendsFor）——
 *  prod 构建下 override 也落家族域名，切换器不再把 prod 用户指回 localhost。 */
export function getActiveBackend(): BackendEntry {
  const override = readOverride();
  if (override) {
    return knownBackendsFor(isProdBuild()).find((b) => b.mode === override)!;
  }
  // 1.C-4 浏览器档真默认：nextjs（无效覆盖 readOverride 已滤掉，同走此分支）
  if (typeof window !== "undefined") {
    return knownBackendsFor(isProdBuild()).find((b) => b.mode === DEFAULT_BACKEND_KEY)!;
  }
  return {
    mode: env.apiMode as BackendMode,
    label: env.apiMode,
    baseUrl: env.apiBaseUrl,
  };
}

export function getApiBaseUrl(): string {
  return getActiveBackend().baseUrl;
}

export function getApiMode(): string {
  return getActiveBackend().mode;
}

/** 写运行时覆盖；注册表外 mode 直接 throw（防脏值静默失效） */
export function setBackendOverride(mode: BackendMode): void {
  if (!(mode in BACKEND_LABELS)) throw new Error(`unknown backend mode: ${mode}`);
  if (typeof window === "undefined" || !window.localStorage) return;
  window.localStorage.setItem(OVERRIDE_KEY, mode);
}

export function clearBackendOverride(): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.removeItem(OVERRIDE_KEY);
  } catch {
    /* ignore */
  }
}
