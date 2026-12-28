// LoginPage 六语切换（2026-12-26 镜像波，正典 lab-nextjs login-page-i18n.dom.test.tsx）。
// 切换器面不挂功能 ID（1.A⑯/1.B㉒ 人裁先例：dev 诊断工具）。
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthProvider, __testReset } from "../../../src/state/auth-context";
import { LoginPage } from "../../../src/pages/LoginPage";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, setLocale } from "@/i18n";

const calls: { method: string; url: string }[] = [];

vi.mock("axios", () => ({
  default: {
    isAxiosError: (e: unknown) => e instanceof Error && "response" in (e as object),
    get: async (url: string) => {
      calls.push({ method: "GET", url });
      // 挂起 authorize：页面停留在「正在跳」状态，便于断言状态文案随语言切换
      return new Promise(() => {});
    },
    post: async () => {
      throw new Error("login i18n 测试不应触达 POST");
    },
    create: () => {
      throw new Error("login i18n 测试不应触达 axios.create");
    },
    interceptors: { request: { use: () => 0 }, response: { use: () => 0 } },
  },
}));

function renderAt(path: string) {
  return render(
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

function openLanguageMenu(): void {
  const root = screen.getByTestId("language-switcher");
  const trigger = root.querySelector("button");
  expect(trigger).toBeTruthy();
  fireEvent.pointerDown(trigger as HTMLElement, {
    button: 0,
    ctrlKey: false,
    pointerType: "mouse",
  });
}

function pickLanguage(code: string): void {
  openLanguageMenu();
  fireEvent.click(screen.getByTestId(`language-option-${code}`));
}

beforeEach(() => {
  cleanup();
  calls.length = 0;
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

describe("LoginPage 六语切换器", () => {
  it("默认 zh-CN：中文标题/状态文案 + 切换器显示简体中文", async () => {
    renderAt("/login");
    await waitFor(() =>
      expect(screen.getByTestId("login-status").textContent).toContain(
        "未登录，正在跳 SaaS 多租户多应用身份平台（backend=nextjs）…",
      ),
    );
    expect(document.body.textContent).toContain("建筑工程实验室管理系统");
    expect(document.body.textContent).toContain("SSO 登录（OAuth 2.0 授权码模式）");
    expect(screen.getByTestId("language-switcher").textContent).toContain("简体中文");
  });

  it("切到 English：标题/状态/后端切换器同步英文，localStorage 持久化 + html lang=en", async () => {
    renderAt("/login");
    await waitFor(() =>
      expect(screen.getByTestId("login-status").textContent).toContain("未登录"),
    );
    pickLanguage("en");
    await waitFor(() =>
      expect(document.body.textContent).toContain("Construction Lab Management System"),
    );
    expect(document.body.textContent).toContain(
      "SSO sign-in (OAuth 2.0 authorization code flow)",
    );
    expect(screen.getByTestId("login-status").textContent).toContain(
      "Not signed in, redirecting to SaaS multi-tenant multi-app identity platform (backend=nextjs)...",
    );
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(document.documentElement.lang).toBe("en");
    expect(screen.getByTestId("language-switcher").textContent).toContain("English");
  });

  it("切到 Deutsch：标题与带参数状态文案同步翻译", async () => {
    renderAt("/login");
    await waitFor(() =>
      expect(screen.getByTestId("login-status").textContent).toContain("未登录"),
    );
    pickLanguage("de");
    await waitFor(() =>
      expect(document.body.textContent).toContain("Bauingenieur-Laborverwaltungssystem"),
    );
    expect(screen.getByTestId("login-status").textContent).toContain(
      "Nicht angemeldet, Weiterleitung zur SaaS-Plattform für mehrere Mandanten und Apps (backend=nextjs)...",
    );
  });

  it("其余三语标题均可渲染（zh-TW / ja / es）", async () => {
    renderAt("/login");
    const expected: Record<string, { title: string; name: string }> = {
      "zh-TW": { title: "建築工程實驗室管理系統", name: "繁體中文" },
      ja: { title: "建築工学実験室管理システム", name: "日本語" },
      es: {
        title: "Sistema de gestión de laboratorio de ingeniería civil",
        name: "Español",
      },
    };
    for (const [code, { title, name }] of Object.entries(expected)) {
      pickLanguage(code);
      await waitFor(() => expect(document.body.textContent).toContain(title));
      expect(screen.getByTestId("language-switcher").textContent).toContain(name);
    }
  });

  it("切到 English 后后端切换器菜单标题同步翻译", async () => {
    renderAt("/login");
    await waitFor(() =>
      expect(screen.getByTestId("login-status").textContent).toContain("未登录"),
    );
    pickLanguage("en");
    await waitFor(() =>
      expect(screen.getByTestId("backend-switcher-trigger").textContent).toContain(
        "nextjs",
      ),
    );
    fireEvent.pointerDown(screen.getByTestId("backend-switcher-trigger"), {
      button: 0,
      ctrlKey: false,
      pointerType: "mouse",
    });
    await waitFor(() =>
      expect(document.body.textContent).toContain("Backend (switch at runtime)"),
    );
    expect(
      screen.getByTestId("backend-switcher-trigger").getAttribute("title"),
    ).toContain("Current backend:");
  });

  it("localStorage 预存 lab.locale=ja → 首渲染恢复日语", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "ja");
    renderAt("/login");
    await waitFor(() =>
      expect(document.body.textContent).toContain("建築工学実験室管理システム"),
    );
    expect(document.documentElement.lang).toBe("ja");
  });

  it("state 校验失败的错误状态也随语言切换（预存 en）", async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    sessionStorage.setItem("lab.sso.state", "st-real");
    renderAt("/login?code=cd-1&state=st-fake");
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        "State verification failed (session may have expired or been tampered with). Please sign in again.",
      ),
    );
  });
});
