// 1.C-5 接收端钉——OAuth 回跳 ?backend= 参数落地（2026-12-13 人裁，正典镜像
// lab-nextjs login/page.tsx 接收端：state 校验通过后才落地，防伪造 URL 翻用户
// 后端偏好；无效 key 忽略；基址变化时清残留对新后端重走 SSO）。
//
// mock 面与 loginPageSso.dom.test.tsx 同款：axios vi.mock 可编程队列；
// LoginPage 走真 backend-config（localStorage lab.backend.override）。
// 切换器面不挂功能 ID（1.A⑯ 人裁先例：dev 诊断工具）。
import { describe, beforeEach, expect, it, vi } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

type MockResponse = { status: number; data: unknown };
// config 记录面：orval 经第二参携带 baseURL（重走断言靠它，url 是相对路径）
const queue: MockResponse[] = [];
const calls: { method: string; url: string; body?: unknown; config?: unknown }[] = [];

vi.mock("axios", () => ({
  default: {
    isAxiosError: (e: unknown) => e instanceof Error && "response" in (e as object),
    get: async (url: string, config?: unknown) => {
      calls.push({ method: "GET", url, config });
      const r = queue.shift();
      if (!r || r.status >= 400) {
        throw Object.assign(new Error(`HTTP ${r?.status ?? "no-mock"}`), { response: r });
      }
      return { status: r.status, data: r.data };
    },
    post: async (url: string, body?: unknown, config?: unknown) => {
      calls.push({ method: "POST", url, body, config });
      const r = queue.shift();
      if (!r || r.status >= 400) {
        throw Object.assign(new Error(`HTTP ${r?.status ?? "no-mock"}`), { response: r });
      }
      return { status: r.status, data: r.data };
    },
    create: () => {
      throw new Error("backend-param test 不应触达 axios.create");
    },
    interceptors: { request: { use: () => 0 }, response: { use: () => 0 } },
  },
}));

import { AuthProvider, __testReset } from "../../../src/state/auth-context";
import { LoginPage } from "../../../src/pages/LoginPage";

const OVERRIDE_KEY = "lab.backend.override";

// jsdom href 赋值拦截（loginPageSso.dom.test.tsx 同款 Proxy）
function interceptLocationHref(): { assigned: () => string; restore: () => void } {
  const original = window.location;
  let assignedHref = "";
  Object.defineProperty(window, "location", {
    configurable: true,
    get() {
      return new Proxy(original, {
        set(target, prop, value) {
          if (prop === "href") {
            assignedHref = String(value);
            return true;
          }
          return Reflect.set(target, prop, value);
        },
      });
    },
  });
  return {
    assigned: () => assignedHref,
    restore: () =>
      Object.defineProperty(window, "location", { configurable: true, value: original }),
  };
}

function renderAt(path: string) {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div data-testid="home">业务页</div>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

beforeEach(() => {
  cleanup();
  queue.length = 0;
  calls.length = 0;
  __testReset();
  localStorage.clear();
  sessionStorage.clear();
});

describe("OAuth 回跳 backend 参数接收端（state 通过后才落地）", () => {
  it("backend=当前后端（nextjs 默认）→ 不改覆盖，照常换 token", async () => {
    sessionStorage.setItem("lab.sso.state", "s-1");
    queue.push({
      status: 200,
      data: { token: "jwt-1", refreshToken: "rt-1", user: { id: "u1" }, tenants: [] },
    });
    renderAt("/login?code=c-1&state=s-1&backend=nextjs");
    await waitFor(
      () => {
        expect(calls.some((c) => c.url.includes("/sso/callback"))).toBe(true);
      },
      { timeout: 10_000 },
    );
    // 同值不写覆盖（无谓写入钉）
    expect(localStorage.getItem(OVERRIDE_KEY)).toBeNull();
    // callback POST 带 code/state（换 token 主链不受影响）
    const cb = calls.find((c) => c.url.includes("/sso/callback"));
    expect(cb?.method).toBe("POST");
  });

  it("backend=aspnetcore（≠当前）→ 落地覆盖 + 对新后端重走 authorize，不换旧 code 的 token", async () => {
    sessionStorage.setItem("lab.sso.state", "s-1");
    const loc = interceptLocationHref();
    // 重走 authorize 的响应（authorizeUrl 形状）
    queue.push({
      status: 200,
      data: { authorizeUrl: "http://localhost:5101/oauth/authorize" },
    });
    try {
      renderAt("/login?code=c-1&state=s-1&backend=aspnetcore");
      await waitFor(
        () => {
          expect(localStorage.getItem(OVERRIDE_KEY)).toBe("aspnetcore");
        },
        { timeout: 10_000 },
      );
      // 重走钉：authorize 打到 aspnetcore 基址（dev 表 :5204，config.baseURL 面），
      // callback 未发（旧 code 只与旧后端 authorize 配对）
      await waitFor(() => {
        expect(
          calls.some(
            (c) =>
              c.url.includes("/sso/authorize") &&
              String(
                (c.config as { baseURL?: string } | undefined)?.baseURL ?? "",
              ).includes(":5204"),
          ),
        ).toBe(true);
      });
      expect(calls.some((c) => c.url.includes("/sso/callback"))).toBe(false);
    } finally {
      loc.restore();
    }
  });

  it("无效 backend key → 忽略，照常换 token", async () => {
    sessionStorage.setItem("lab.sso.state", "s-1");
    queue.push({
      status: 200,
      data: { token: "jwt-1", refreshToken: "rt-1", user: { id: "u1" }, tenants: [] },
    });
    renderAt("/login?code=c-1&state=s-1&backend=no-such-backend");
    await waitFor(
      () => {
        expect(calls.some((c) => c.url.includes("/sso/callback"))).toBe(true);
      },
      { timeout: 10_000 },
    );
    expect(localStorage.getItem(OVERRIDE_KEY)).toBeNull();
  });

  it("state 校验失败 → backend 不落地（防伪造 URL 翻用户偏好）", async () => {
    sessionStorage.setItem("lab.sso.state", "s-1");
    renderAt("/login?code=c-1&state=evil&backend=aspnetcore");
    // 让 effect 跑完（state 失败分支同步完成）
    await waitFor(
      () => {
        expect(screen.getByTestId("login-status").textContent).toContain(
          "state 校验失败",
        );
      },
      { timeout: 10_000 },
    );
    expect(localStorage.getItem(OVERRIDE_KEY)).toBeNull();
    expect(calls.length).toBe(0);
  });
});
