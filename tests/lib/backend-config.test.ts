// backend-config 运行时后端选择（2026-09-23 用户裁定收窄 ADR-0014，镜像
// lab-management-system-vue src/api/backend-config.ts）。
//
// 本文件跑 node 档（无 window/localStorage）：只测纯函数语义——注册表形状、
// env 权威缺省、未知 mode 防脏值 throw、无 storage 时写覆盖静默 no-op。
// localStorage 覆盖的读写语义（jsdom 档）见 backend-switcher.dom.test.tsx。

import { describe, it, expect, afterEach } from "vitest";
import {
  KNOWN_BACKENDS,
  DEFAULT_BACKEND_KEY,
  knownBackendsFor,
  getActiveBackend,
  getApiBaseUrl,
  getApiMode,
  setBackendOverride,
} from "@/api/backend-config";

describe("backend-config（七真后端注册表 + env 权威缺省）", () => {
  it("KNOWN_BACKENDS（本档=非 prod 构建）= 七真后端 dev 表，端口分段 5200 段", () => {
    expect(KNOWN_BACKENDS.map((b) => b.mode)).toEqual([
      "nextjs",
      "aspnetcore",
      "springboot",
      "rails",
      "fastapi",
      "laravel",
      "go",
    ]);
    expect(KNOWN_BACKENDS.map((b) => b.baseUrl)).toEqual([
      "http://localhost:5201",
      "http://localhost:5204",
      "http://localhost:5205",
      "http://localhost:5206",
      "http://localhost:5207",
      "http://localhost:5210",
      "http://localhost:5211",
    ]);
  });

  it("knownBackendsFor(true) = prod 域名表（2026-12-04 人裁：prod 切换器显示家族域名 lab-<stack>.xiangru.uk，禁 localhost）", () => {
    expect(knownBackendsFor(true).map((b) => [b.mode, b.baseUrl])).toEqual([
      ["nextjs", "https://lab-nextjs.xiangru.uk"],
      ["aspnetcore", "https://lab-aspnetcore.xiangru.uk"],
      ["springboot", "https://lab-springboot.xiangru.uk"],
      ["rails", "https://lab-rails.xiangru.uk"],
      ["fastapi", "https://lab-fastapi.xiangru.uk"],
      ["laravel", "https://lab-laravel.xiangru.uk"],
      ["go", "https://lab-go.xiangru.uk"],
    ]);
  });

  it("knownBackendsFor(false) = dev localhost 表（5200 段端口 SSOT，multi-repo-family §6）", () => {
    expect(knownBackendsFor(false).map((b) => [b.mode, b.baseUrl])).toEqual(
      KNOWN_BACKENDS.map((b) => [b.mode, b.baseUrl]),
    );
  });

  it("注册表=全契约管理面七栈；ktor 契约缺面/django 无 prod 部署/rules 五域服务/print 渲染器不入列（2026-12-04 人裁+prod 探针在案）", () => {
    const modes = knownBackendsFor(true).map((b) => b.mode);
    expect(modes).not.toContain("kotlin");
    expect(modes).not.toContain("django");
    expect(modes).not.toContain("rules");
    expect(modes).not.toContain("print");
  });

  it("无覆盖时回落 env 派生（.env.test: VITE_API_MODE=nextjs / VITE_API_BASE_URL=:5201）", () => {
    const active = getActiveBackend();
    expect(active.mode).toBe("nextjs");
    expect(getApiMode()).toBe("nextjs");
    expect(getApiBaseUrl()).toBe("http://localhost:5201");
  });

  it("setBackendOverride 未知 mode 直接 throw（防脏值静默失效）", () => {
    expect(() => setBackendOverride("msw" as never)).toThrow(/unknown backend mode/);
  });
});

// 1.C-4（2026-12-09 人裁）：真默认 nextjs——浏览器无覆盖/无效覆盖归一 DEFAULT；
// SSR（无 window）保持 env 派生语义。本文件跑 node 档（无 window）：
// 浏览器档用「装 window + 假 localStorage」模拟（lab-nextjs 同款手法）。
describe("1.C-4 真默认 nextjs 归一", () => {
  /** node 档模拟浏览器：装 globalThis.window（readOverride/browser 判定读它） */
  function installBrowserWindow(): { storage: Map<string, string>; restore: () => void } {
    const store = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, String(v)),
        removeItem: (k: string) => void store.delete(k),
      },
    };
    return {
      storage: store,
      restore: () => {
        delete (globalThis as { window?: unknown }).window;
      },
    };
  }

  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it("DEFAULT_BACKEND_KEY = nextjs（真默认，1.C-4）", () => {
    expect(DEFAULT_BACKEND_KEY).toBe("nextjs");
  });

  it("浏览器无覆盖 → 归一 nextjs（dev 表 localhost:5201），env 派生不再兜底", () => {
    const { restore } = installBrowserWindow();
    try {
      const active = getActiveBackend();
      expect(active.mode).toBe("nextjs");
      expect(active.baseUrl).toBe("http://localhost:5201");
    } finally {
      restore();
    }
  });

  it("浏览器无效覆盖（跨构建遗留）→ 归一 nextjs", () => {
    const { storage, restore } = installBrowserWindow();
    try {
      storage.set("lab.backend.override", "legacy-nginx");
      expect(getActiveBackend().mode).toBe("nextjs");
    } finally {
      restore();
    }
  });

  it("SSR（无 window）→ env 派生保持（.env.test: nextjs/:5201）——服务端语义不归一", () => {
    // 本档本就无 window：直接断言 env 派生分支
    expect(getActiveBackend().mode).toBe("nextjs");
    expect(getApiBaseUrl()).toBe("http://localhost:5201");
  });
});
