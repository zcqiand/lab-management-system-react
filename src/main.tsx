import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
// KaTeX 公式渲染样式（MarkdownRemark 消费；正典=nextjs globals.css 引入，
// vite 形态走全局入口同语义）
import "katex/dist/katex.min.css";
import App from "./App";
import { AuthProvider, refreshSessionForInterceptor } from "./state/auth-context";
import { installHttpClient } from "./api/http-client";
import { TOKEN_STORAGE_KEYS } from "./api/contracts";

// axios 拦截器（orval 全局 axios，features 层数据获取同走这里）：baseUrl 走
// env（VITE_API_BASE_URL），token 走契约 key lab.accessToken；401 时单飞刷新
// （refreshSessionForInterceptor）后重放一次，刷新失败清持久化落 anonymous
// （不在此直接跳路由 — FSM 状态变化由 useRequireAuth 守卫消费并重定向）
installHttpClient(
  () => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEYS.accessToken);
    } catch {
      return null;
    }
  },
  () => {
    for (const key of Object.values(TOKEN_STORAGE_KEYS)) {
      try {
        localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    }
  },
  refreshSessionForInterceptor,
);

// ADR-0012 v0.3.0：删除 SW bootstrap（Service Worker 模式完全删除）。
// dev 路径走 msw-http 独立 HTTP server（@lab/management-system-msw/src/server.ts 起 :5200）。
async function bootstrap() {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AuthProvider>
        <App />
      </AuthProvider>
    </StrictMode>,
  );
}

void bootstrap();
