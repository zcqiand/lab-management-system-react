// 集中读取 import.meta.env.VITE_* 配置 + 默认值。
//
// ADR-0014 — 完全镜像 saas-identity-platform-nextjs：
//   后端塌缩到单 URL + 显示标签。删除 4 槽位 backendBaseUrls +
//   defaultBackend。saas-base-url 保留（lab → saas SSO 跳板仍需独立 env）。
//
// ADR-0012 v0.3.0：删除 enableMsw（MSW Service Worker 模式已删除）。
//
// 规则：
//   - 所有值都有默认值（dev 离线也能跑）
//   - VITE_API_BASE_URL 默认 http://localhost:5201（真 nextjs；2026-09-17 msw 剔除后）
//   - 单元测试可通过 vitest 的 import.meta.env stub 注入

export const env = {
  devPort: Number(readEnv("VITE_DEV_PORT", "5202")) || 5202,

  // === 后端（ADR-0014：单 URL；msw 剔除后默认真 nextjs）===
  apiBaseUrl: readEnv("VITE_API_BASE_URL", "http://localhost:5201"),
  apiMode: readEnv("VITE_API_MODE", "nextjs"),

  // === saas（SSO 跳板仍需独立 env）===
  saasBaseUrl: readEnv("VITE_SAAS_BASE_URL", "http://localhost:5101"),

  // === print 渲染服务（SPA 直连批 2026-12-03）===
  // react SPA 浏览器跨域直连 print（5215；print 侧 CORS 白名单放行本仓 dev/prod
  // origin），无 nextjs 同源代理；Bearer JWT 随请求透传。dev 默认 5215。
  printApiUrl: readEnv("VITE_PRINT_API_URL", "http://localhost:5215"),

  // === rules 域微服务（rules-直连镜像批 2026-12-03，镜像 nextjs
  // NEXT_PUBLIC_LAB_RULES_API_URL → vite VITE_ 前缀）===
  // rules 域 8 组端点（calculation-methods / technical-requirements /
  // param-interfaces / report-name-interfaces / report-names / catalog / calc /
  // inspection{standards,parameters,links/standard-parameter}）浏览器跨域直连
  // rules 5214（rules 侧 CORS 白名单放行本仓 origin）；分流判定 SSOT 见
  // src/api/rules-dispatch.ts。dev 默认 5214。
  rulesApiUrl: readEnv("VITE_LAB_RULES_API_URL", "http://localhost:5214"),
} as const;

function readEnv(key: string, fallback: string): string {
  // 区分「未设」(undefined) 和「空串」(explicit empty)：
  //   - 未设 → fallback（dev 默认走真 nextjs :5201）
  //   - 空串 → ""（测试 .env.test 用，fetch 走相对 URL，@mswjs/node setupServer 拦截）
  // v0.3.0 之前用 `v.length > 0` 把两者合并，导致 .env.test 的空 baseUrl 被
  // 当成未设，回退到绝对 URL，setupServer handler（用相对路径）不匹配。
  try {
    const v = (import.meta.env as Record<string, string | undefined>)[key];
    return v === undefined ? fallback : v;
  } catch {
    return fallback;
  }
}
