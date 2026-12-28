// LoginPage SSO 回跳 locale 参数接收端 + authorize 发起端 locale 随行
// （2026-12-26 六语镜像波，正典 lab-nextjs login-page-locale-param.dom.test.tsx）。
// saas 登录页语言选择随 OAuth 回跳以 ?locale=<code> 带回；lab 在 state 校验通过后
// 落地 lab.locale（与 ?backend= 同款防伪造姿态：state 不通过不落地）。
// 注意：测试标题不带 M/F/I 字面（fnReporter 正则会误吸作 functional coverage）。
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthProvider, __testReset } from "../../../src/state/auth-context";
import { LoginPage } from "../../../src/pages/LoginPage";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, setLocale } from "@/i18n";

type MockResponse = { status: number; data: unknown };
const queue: MockResponse[] = [];

vi.mock("axios", () => ({
  default: {
    isAxiosError: (e: unknown) => e instanceof Error && "response" in (e as object),
    get: async () => {
      const r = queue.shift();
      if (!r || r.status >= 400) {
        throw Object.assign(new Error(`HTTP ${r?.status ?? "no-mock"}`), { response: r });
      }
      return { status: r.status, data: r.data };
    },
    post: async () => {
      const r = queue.shift();
      if (!r || r.status >= 400) {
        throw Object.assign(new Error(`HTTP ${r?.status ?? "no-mock"}`), { response: r });
      }
      return { status: r.status, data: r.data };
    },
    create: () => {
      throw new Error("locale-param test 不应触达 axios.create");
    },
    interceptors: { request: { use: () => 0 }, response: { use: () => 0 } },
  },
}));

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
  __testReset();
  setLocale(DEFAULT_LOCALE);
  localStorage.clear();
  sessionStorage.clear();
  document.documentElement.lang = "zh-CN";
  window.history.replaceState(null, "", "/login");
});

afterEach(() => {
  setLocale(DEFAULT_LOCALE);
  localStorage.clear();
  sessionStorage.clear();
  document.cookie = "lab_locale=; max-age=0; path=/";
  document.documentElement.lang = "zh-CN";
});

describe("LoginPage SSO locale 参数（四语随行 + 回跳接收）", () => {
  it("回跳 ?locale=en（state 匹配）→ 落地 lab.locale + html lang=en + URL 清参", async () => {
    sessionStorage.setItem("lab.sso.state", "st-1");
    queue.push({
      status: 200,
      data: { token: "jwt-1", refreshToken: "rt-1", user: { id: "u1" }, tenants: [] },
    });
    renderAt("/login?code=cd-1&state=st-1&locale=en");

    await waitFor(() => expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en"));
    await waitFor(() => expect(screen.getByTestId("home")).toBeTruthy());
    expect(document.documentElement.lang).toBe("en");
    expect(window.location.search).not.toContain("locale=");
  });

  it("非法 locale 参数忽略，不写 localStorage", async () => {
    sessionStorage.setItem("lab.sso.state", "st-1");
    queue.push({
      status: 200,
      data: { token: "jwt-1", refreshToken: "rt-1", user: { id: "u1" }, tenants: [] },
    });
    renderAt("/login?code=cd-1&state=st-1&locale=bogus");

    await waitFor(() => expect(screen.getByTestId("home")).toBeTruthy());
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull();
  });

  it("state 不匹配时 ?locale= 不落地（防伪造 URL 翻语言偏好）", async () => {
    sessionStorage.setItem("lab.sso.state", "st-real");
    renderAt("/login?code=cd-1&state=st-fake&locale=en");

    await waitFor(() =>
      expect(screen.getByTestId("login-status").textContent).toContain("state 校验失败"),
    );
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull();
  });

  it("非默认语言发起 authorize → 跳转 URL 带 ?locale=ja 并保留原参数", async () => {
    setLocale("ja");
    sessionStorage.setItem("lab.sso.state", "st-1");
    queue.push({
      status: 200,
      data: { authorizeUrl: "http://saas:5101/login?client_id=lab&state=st-1" },
    });
    const loc = interceptLocationHref();
    try {
      renderAt("/login");
      await waitFor(() => {
        const url = new URL(loc.assigned());
        expect(url.searchParams.get("locale")).toBe("ja");
        expect(url.searchParams.get("client_id")).toBe("lab");
        expect(url.searchParams.get("state")).toBe("st-1");
      });
    } finally {
      loc.restore();
    }
  });

  it("默认 zh-CN 发起 authorize → 跳转 URL 不带 locale 键", async () => {
    sessionStorage.setItem("lab.sso.state", "st-1");
    queue.push({
      status: 200,
      data: { authorizeUrl: "http://saas:5101/login?client_id=lab&state=st-1" },
    });
    const loc = interceptLocationHref();
    try {
      renderAt("/login");
      await waitFor(() => {
        expect(loc.assigned()).toBe("http://saas:5101/login?client_id=lab&state=st-1");
      });
    } finally {
      loc.restore();
    }
  });
});
