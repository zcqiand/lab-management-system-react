// LoginPage — M01.F05.I03（SSO OAuth 2.0 授权码流）纯 orchestrator，镜像 nextjs /login。
//
// 对齐 nextjs 模型（2026-08-19 OAuth 2.0 收口）：登录全部委托 SaaS 多租户多应用身份平台走
// OAuth 2.0 授权码模式（RFC 6749），lab 后端 confidential client（持 client_secret）。
// 两分支：
//   1. URL 带 ?code=&state=（saas 已授权）→ 验 state（防 CSRF）→ POST /api/auth/sso/callback
//      换 lab 自家 JWT（grant_type=authorization_code，client_secret 仅后端持有，
//      saas token 不出 lab 后端）→ setSession 进业务页
//   2. 无回调参数 → 生成 state 存 sessionStorage → GET /api/auth/sso/authorize
//      （response_type=code, client_id, redirect_uri, state）→ window.location 跳 saas
// 旧的 ?token= shortcut 已删除：不符合 OAuth 2.0 + 首登缺 refreshToken 必抛错。
// SSO 环路保护（bad-path-redirect flag）保留：saas 返回 /undefined 时降级提示。

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FlaskConical } from "lucide-react";
import { AxiosError } from "axios";
import { useAuth } from "@/state/auth-context";
import {
  getApiBaseUrl,
  getApiMode,
  getActiveBackend,
  setBackendOverride,
  KNOWN_BACKENDS,
  type BackendMode,
} from "@/api/backend-config";
import { env } from "@/lib/env";
import { authSsoAuthorize, authSsoCallback } from "@/api/endpoints/auth/auth";
import { sanitizeRedirect } from "@/lib/sanitize-redirect";
import { clearSsoBroken } from "@/components/app/bad-path-redirect";
import { BackendSwitcher } from "@/components/app/backend-switcher";
import { LanguageSwitcher } from "@/components/app/language-switcher";
import { isLocale, setLocale, withLocaleParam } from "@/i18n";
import { useI18n } from "@/i18n/use-i18n";
import type {
  LoginResponse,
  OAuthGrantType,
  OAuthResponseType,
} from "@/api/endpoints/model";

// OAuth 2.0 client_id：契约必填参数，但真 client_id 由 lab 后端 env 权威持有
// （springboot LAB_SAAS_CLIENT_ID；nextjs SAAS_OAUTH_CLIENT_ID），
// 前端传的值会被后端忽略，但 saas authorize 端点会查 oauth_client.client_id ——
// 2026-09-14 实测库值为字符串 'lab-management'（非 UUID；UUID 行 id 是历史残留，
// 按 UUID 发起 authorize 必 INVALID_CLIENT）。
// （2026-08-29 修 prod 401：lab-react 之前硬编码 "lab-management" → 改 env 读；与 lab-nextjs 同款。）
// ADR-0019：删除 UUID 字面 fallback。dev 期 .env.local 显式声明
// VITE_SAAS_CLIENT_ID；prod 由 Dockerfile ENV / deploy 脚本注入。
// 空串视为「显式设空」（测试同源相对 URL 模式），只查 undefined throw。
const OAUTH_CLIENT_ID = (() => {
  const v = import.meta.env.VITE_SAAS_CLIENT_ID;
  if (v === undefined) {
    throw new Error(
      "VITE_SAAS_CLIENT_ID env is required (ADR-0019 禁 UUID 字面兜底). " +
        "Set in .env.local (dev) or Dockerfile ENV (prod).",
    );
  }
  return v;
})();
const SSO_STATE_STORAGE_KEY = "lab.sso.state";
// 业务回跳路径（?from=）存 sessionStorage 随 state 走。RFC 6749 §3.1.2 要求
// redirect_uri 与注册白名单精确匹配——不能把 from 塞进 redirect_uri（带 query
// 的变体 /login?from=%2F 匹配不上白名单注册的裸 /login，saas 必返 INVALID_REDIRECT_URI）。
const SSO_FROM_STORAGE_KEY = "lab.sso.from";

// 生成 OAuth 2.0 state 字符串（防 CSRF，RFC 6749 §10.12）。
// crypto.getRandomValues 是浏览器原生密码学随机，足够强；生成的字符串 base64url 编码。
function generateOauthState(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// 计算 authorize/callback 的 redirect_uri：lab 自己绝对地址的裸 /login 路径。
// RFC 6749 §3.1.2：必须与 saas 注册白名单精确匹配，不带任何 query 参数。
// 业务回跳（from）不放这里，走 SSO_FROM_STORAGE_KEY。
function computeRedirectUri(): string {
  if (typeof window === "undefined") return "/login";
  return `${window.location.origin}/login`;
}

type LoginStatus = {
  key: string;
  params?: Record<string, string | number>;
};

export function LoginPage() {
  const { state, setSession } = useAuth();
  const baseUrl = getApiBaseUrl();
  const apiMode = getApiMode();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { t } = useI18n();
  const [status, setStatus] = useState<LoginStatus>({
    key: "login.status.checking",
  });

  // ADR-0014：后端塌缩到单 URL 后，"当前 backend 是否启用 SSO" 简化为
  // "是否配了后端"（baseUrl 非空 = 同源走 Route Handler 或跨源走真后端，SSO 都可达）。
  // 历史上 msw/nextjs/springboot/aspnetcore 都已落地 SSO handler，不再按 mode 区分。
  const ssoEnabled = true;

  useEffect(() => {
    void (async () => {
      if (!ssoEnabled) {
        setStatus({ key: "login.status.ssoDisabled", params: { backend: apiMode } });
        return;
      }
      // 等 hydrate 完成（state.kind: idle → anonymous）后再触发 SSO。
      // 否则 StrictMode + state 转移会让这个 effect 多次跑、覆盖 sessionStorage 的 csrfState，
      // 回跳时 state 校验失败（一直卡在 "state 校验失败" 页）。
      if (state.kind !== "anonymous") return;

      // SSO loop break：saas 端返回 /undefined 字面量时跳过 SSO，显示提示不再跳。
      if (typeof window !== "undefined" && sessionStorage.getItem("lab.sso.broken")) {
        setStatus({ key: "login.status.ssoBroken" });
        return;
      }

      // 阶段 1：OAuth 2.0 授权码模式（RFC 6749 §4.1）
      // saas 回跳带 ?code=&state= → 先验 state（防 CSRF）→ POST sso/callback
      // 换 lab 自家 JWT（grant_type=authorization_code，client_secret 仅后端持有，
      // saas token 不出 lab 后端）→ setSession 进业务页。
      const code = params.get("code");
      const stateParam = params.get("state");
      const fromParam = params.get("from");
      // 回跳时 URL 是裸 /login（redirect_uri 不带 query），from 从 sessionStorage 恢复
      const fromStored =
        typeof window !== "undefined"
          ? sessionStorage.getItem(SSO_FROM_STORAGE_KEY)
          : null;
      const from = fromParam ?? fromStored;
      // 阶段 2 的 authorize 抽成局部函数（定义在分支前，回调分支的重走入口与
      // 流尾常规入口共用——1.C-5）：① 流尾无回调参数 ② backend 回传落地后重走。
      const startAuthorize = async () => {
        // 调用时新鲜读基址/模式（非渲染期闭包）：backend 回传落地要求对新后端
        // 发起 authorize，闭包值是旧渲染快照会打回旧后端（lab-nextjs 同款纪律）。
        const authorizeBaseUrl = getApiBaseUrl();
        setStatus({
          key: "login.status.redirecting",
          params: { backend: getApiMode() },
        });
        // from 存 sessionStorage 随 state 走（redirect_uri 保持裸 /login 精确匹配白名单）
        if (from) sessionStorage.setItem(SSO_FROM_STORAGE_KEY, from);
        // 用绝对 URL 指向本仓裸 /login。saas 收到 redirect_uri 后会原样回跳到
        // /login?code=...&state=...，让 LoginPage 进入阶段 1 验 state 后换 token。
        // client_id 与 saas 注册的应用标识对应。
        // 幂等：StrictMode 让 effect 多次跑时复用已存的 csrfState，避免用不同 state 覆盖
        // sessionStorage 导致回跳时 state 校验失败。
        let csrfState = sessionStorage.getItem(SSO_STATE_STORAGE_KEY);
        if (!csrfState) {
          csrfState = generateOauthState();
          sessionStorage.setItem(SSO_STATE_STORAGE_KEY, csrfState);
        }
        try {
          const resp = await authSsoAuthorize(
            {
              response_type: "code" satisfies OAuthResponseType,
              client_id: OAUTH_CLIENT_ID,
              redirect_uri: computeRedirectUri(),
              state: csrfState,
            },
            { baseURL: authorizeBaseUrl },
          );
          const url = (resp.data as { authorizeUrl?: string }).authorizeUrl;
          if (url) {
            window.location.href = withLocaleParam(url);
          } else {
            setStatus({ key: "login.status.authorizeUrlMissing" });
          }
        } catch (err) {
          setStatus({
            key: "login.status.authorizeFailed",
            params: { message: (err as Error).message ?? "unknown" },
          });
          sessionStorage.removeItem(SSO_STATE_STORAGE_KEY);
        }
      };
      if (code && stateParam) {
        // 验 state：sessionStorage 存的 vs URL 回跳的必须一致（防 CSRF 攻击）。
        // 失败说明 state 被偷换或 session 过期，拒换 token 并清掉 storage 让用户重试。
        const expectedState =
          typeof window !== "undefined"
            ? sessionStorage.getItem(SSO_STATE_STORAGE_KEY)
            : null;
        if (!expectedState || expectedState !== stateParam) {
          setStatus({ key: "login.status.stateInvalid" });
          sessionStorage.removeItem(SSO_STATE_STORAGE_KEY);
          return;
        }
        // state 验证通过，立即清掉（一次性）
        sessionStorage.removeItem(SSO_STATE_STORAGE_KEY);

        // 跳板回传的语言选择（2026-12-26 六语镜像波）：saas 登录页切换器选择随
        // OAuth 回跳以 ?locale=<code> 带回；state 校验通过后才落地（防伪造 URL
        // 翻语言偏好）；无效值忽略。
        const localeParam = params.get("locale");
        if (isLocale(localeParam)) {
          setLocale(localeParam);
        }

        // 跳板回传的后端选择（2026-12-13 人裁 1.C-5：回传 backend 参数接线）：
        // saas 登录页切换器选择随 OAuth 回跳以 ?backend= 带回。state 校验通过后才
        // 落地（防伪造 URL 翻用户后端偏好）；无效 key 忽略；与当前同值不落覆盖
        // （无谓写入）。落地后基址变化：旧 code 只与旧后端的 authorize 配对
        // （cookie 按 host 共享不分端口），换 token 必 INVALID_GRANT——清残留
        // 并对新后端重走 authorize（正典镜像 lab-nextjs SSO_FLOW_BACKEND_KEY
        // 记账链语义；startAuthorize 调用时新鲜读基址）。
        const backendParam = params.get("backend");
        if (
          backendParam &&
          KNOWN_BACKENDS.some((b) => b.mode === backendParam) &&
          getActiveBackend().mode !== backendParam
        ) {
          setBackendOverride(backendParam as BackendMode);
          // 清残留（backend 同批清——落地即消费，残留 reload 会二次触发落地链）
          params.delete("code");
          params.delete("state");
          params.delete("backend");
          params.delete("locale");
          const restartSearch = params.toString();
          window.history.replaceState(
            null,
            "",
            window.location.pathname + (restartSearch ? `?${restartSearch}` : ""),
          );
          setStatus({
            key: "login.status.backendChanged",
            params: { backend: backendParam },
          });
          await startAuthorize();
          return;
        }

        // 清掉 URL 上的 code/state 防止 reload 时重复触发阶段 1
        params.delete("code");
        params.delete("state");
        params.delete("locale");
        const cleanSearch = params.toString();
        const cleanUrl =
          window.location.pathname + (cleanSearch ? `?${cleanSearch}` : "");

        setStatus({ key: "login.status.exchangingToken" });
        try {
          const resp = await authSsoCallback(
            {
              grant_type: "authorization_code" satisfies OAuthGrantType,
              code,
              redirect_uri: computeRedirectUri(),
              // RFC 6749 §4.1.3 + shared 契约四字段：state 原样回传（后端 cookie 校验 CSRF）
              state: stateParam,
            },
            { baseURL: baseUrl },
          );
          const data = resp.data as LoginResponse;
          if (data.token) {
            clearSsoBroken();
            await setSession({
              accessToken: data.token,
              user: data.user,
              tenants: data.tenants,
              refreshToken: data.refreshToken,
            });
            // 用 replace 清掉 URL 残留（code/state 已删，但 replace 也保证不留历史记录）
            window.history.replaceState(null, "", cleanUrl);
            sessionStorage.removeItem(SSO_FROM_STORAGE_KEY);
            navigate(sanitizeRedirect(from), { replace: true });
          } else {
            setStatus({ key: "login.status.noToken" });
          }
        } catch (err) {
          // 把 MSW 响应体打到 console，下次触发就能直接看到 INVALID_GRANT 的 message
          // 字符串（不用翻 Network）。生产环境换成 toApiError 走 error boundary。
          const axErr = err as AxiosError<{ code: string; message: string }>;
          console.error("sso callback failed:", axErr.response?.data ?? axErr.message);
          // 失败也清掉 URL 残留的 code/state —— dev server 重启 / Vite HMR 会清空 MSW
          // 进程内的 oauthCodes Map，导致同一个 code 第二次 callback 必返 INVALID_GRANT。
          // 不清 URL 的话，用户每次刷新都会重跑这条失败路径；清掉后用户能直接点登录按钮走密码流程。
          window.history.replaceState(null, "", cleanUrl);
          setStatus({
            key: "login.status.exchangeFailed",
            params: { message: (err as Error).message ?? "unknown" },
          });
        }
        return;
      }

      // 阶段 2：无回调参数 → 常规入口（authorize 体已抽 startAuthorize，定义在分支前）
      await startAuthorize();
    })();
  }, [ssoEnabled, state.kind, params, baseUrl, navigate, setSession, apiMode]);

  // 已登录访问 /login → 直接回业务页（render 期副作用挪进 useEffect，避免
  // "Cannot update a component (BrowserRouter) while rendering a different component" 报错）
  useEffect(() => {
    if (state.kind === "authenticated") {
      navigate(sanitizeRedirect(params.get("from")), { replace: true });
    }
  }, [state.kind, navigate, params]);

  return (
    <div className="bg-muted flex min-h-screen items-center justify-center p-4">
      <div className="bg-background w-full max-w-sm rounded-lg border p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center gap-2">
          <FlaskConical className="text-primary size-8" />
          <h1 className="text-center text-xl font-semibold break-words">
            {t("app.title")}
          </h1>
          <p className="text-muted-foreground text-center text-sm break-words">
            {t("login.subtitle")}
          </p>
          {/* 2026-12-26 多语言镜像波：登录页选语言（六语，默认 zh-CN） */}
          <div className="mt-1 w-full">
            <LanguageSwitcher />
          </div>
        </div>
        <p
          className="text-muted-foreground mb-4 text-sm break-words"
          data-testid="login-status"
        >
          {t(status.key, status.params)}
        </p>
        <p className="text-muted-foreground/70 text-xs break-words">
          {t("login.flowHint")}
        </p>
        <p className="text-muted-foreground/70 text-xs break-words">
          {t("login.demoBackend")}
          {apiMode}
          {t("login.platformSuffix", { saasBaseUrl: env.saasBaseUrl })}
        </p>
        {/* 1.C-4（2026-12-09 人裁）：后端切换器只放登录界面（plain 变体贴浅色卡片） */}
        <div className="mt-4">
          <BackendSwitcher variant="plain" />
        </div>
      </div>
    </div>
  );
}
