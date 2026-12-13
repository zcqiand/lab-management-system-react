// rules 域直连判定（镜像 lab-nextjs src/api/rules-dispatch.ts，spec 2026-11-23
// rules 域直连改造 Task 3；react 镜像批 2026-12-03 段③ L4 在册红清偿）。
//
// 背景：rules 域 8 组端点原走 nextjs 同名 route 自读 PG；2026-11-23 Task 6 随
// 同源代理删除，nextjs 同名 route 已物理移除，基准形状 = 浏览器直连 rules 服务
// （dev http://localhost:5214 / prod https://lab-rules.xiangru.uk，env 键
// VITE_LAB_RULES_API_URL——vite 侧 VITE_ 前缀对齐 nextjs 的
// NEXT_PUBLIC_LAB_RULES_API_URL）。本模块是前缀判定的唯一 SSOT，
// http-client（axios 拦截器）与 apiRequest（低阶 fetch）两 transport 接线统一
// 经 resolveRulesDispatch 分流。
//
// 前缀清单是**具体路径**，禁用 /api/inspection 整段——REQ-2026-044 批②（ADR-0061
// 2026-12-13 人裁）后 inspection 域全部七组已归 rules（字典四组 + links 四组），
// 但 B3 流程域仍留各栈，前缀保持具体路径锁边界，防止相邻路由前缀粘连误命中。
import { env } from "@/lib/env";

export const RULES_DOMAIN_PREFIXES: readonly string[] = [
  "/api/calculation-methods",
  "/api/technical-requirements",
  "/api/param-interfaces",
  "/api/report-name-interfaces",
  "/api/report-names",
  "/api/catalog/",
  "/api/calc/",
  "/api/inspection/standards",
  "/api/inspection/parameters",
  "/api/inspection/links/standard-parameter",
  // REQ-2026-044 批②：M06 全域收敛 rules（字典专项/项目两组 + links 三组）
  "/api/inspection/specialties",
  "/api/inspection/objects",
  "/api/inspection/links/object-parameter",
  "/api/inspection/links/object-standard",
  "/api/inspection/links/specialty-object",
];

/** path 命中 rules 域返回 true（调用方把 baseURL 换成 env.rulesApiUrl）。 */
export function isRulesDomain(path: string): boolean {
  return RULES_DOMAIN_PREFIXES.some((p) => path.startsWith(p));
}

/**
 * axios 层分流：命中 rules 域返回 rules base，其余返回 null（保持现行
 * getApiBaseUrl 链路不变——调用方只在非 null 时覆写 baseURL）。
 */
export function resolveRulesBase(path: string): string | null {
  return isRulesDomain(path) ? env.rulesApiUrl : null;
}
