# ===== lab-management-system-react — Vite SPA production image =====
# Multi-stage: build with node:24-alpine, serve with nginx:alpine.
# 容器内监听 :80;VPS nginx 反代到 host 8011 (lab-react.xiangru.uk)。

# ---------- Stage 1: builder ----------
FROM node:24-alpine AS builder
WORKDIR /app

# 硬约束:npm 依赖一律走 npmmirror (suite root CLAUDE.md §2)
RUN npm config set registry https://registry.npmmirror.com

# alpine 默认无 git / ca-certificates,装上以 clone sibling (file: 依赖 + gen:shared)
RUN apk add --no-cache git ca-certificates

# 拉 sibling 仓（file: 依赖 + gen:shared 需要 sibling 存在）
RUN git clone --depth 1 https://github.com/zcqiand/lab-management-system-msw.git ../lab-management-system-msw \
 && git clone --depth 1 https://github.com/zcqiand/lab-management-system-shared.git ../lab-management-system-shared \
 && git clone --depth 1 https://github.com/zcqiand/lab-management-system-rules.git ../lab-management-system-rules
# rules sibling（REQ-2026-044 批② labRules orval entry 读
# ../lab-management-system-rules/generated/openapi/openapi.yaml——生成物已入库，
# clone 即得。v0.3.35 首航实锤漏 clone=Docker build orval ENOENT deploy 红）

COPY package.json package-lock.json ./
# 用 npm install 不是 npm ci:package.json 引用 file:../lab-management-system-msw
# (file path 版本),旧 lockfile 锁了 0.1.0 → npm ci 严格不匹配。
# npm install 按 package.json + sibling 实际版本安装,自动重写 lockfile。
# --legacy-peer-deps 兼容某些宽松 peer 依赖。
RUN npm install --legacy-peer-deps --no-audit --no-fund

COPY . .
# VITE_* build-time 烘焙(2026-08-28 起 .env.production gitignored,Docker build
# context 里没有它):prod 值在此显式声明,语义与原 .env.production 完全一致。
# 这些是公开 URL 非 secret;改后端出口/模式时同步改这里。
ENV VITE_API_BASE_URL=https://lab-springboot.xiangru.uk
ENV VITE_SAAS_BASE_URL=https://saas-react.xiangru.uk
ENV VITE_API_MODE=springboot
# V014/V015 seed 后 saas apps.client_id=固定 UUID;前端必须发同一值(后端不验证,
# saas-aspnetcore authorize 端点会查 apps 表,字符串 miss 返 401)。与 lab-nextjs 一致。
ENV VITE_SAAS_CLIENT_ID=lab-management
# rules 域直连（2026-12-04 F09/F10 批镜像 nextjs）：src/lib/env.ts:36 rulesApiUrl
# 消费 VITE_LAB_RULES_API_URL；VITE_* build-time 烘焙,运行时 env 对 client bundle
# 无效——缺烘则 prod 包落 env.ts localhost 兜底（用户浏览器不可达,全 rules 直连
# UI 死）。后端 rules CORS 白名单须含本域（rules deploy 脚本同批）。
ENV VITE_LAB_RULES_API_URL=https://lab-rules.xiangru.uk
# print 渲染服务直连（2026-12-03 SPA 直连批）：src/lib/env.ts:27 printApiUrl 消费
# VITE_PRINT_API_URL。**必须随 env 契约扩键同批补烘**——漏烘=prod 包落 env.ts
# localhost:5215 兜底（用户浏览器不可达，报告预览 Failed to fetch，2026-12-05 实锤
# v0.3.14；rules 块同款前科）。print CORS 白名单已放行本域（preflight 实测）。
ENV VITE_PRINT_API_URL=https://lab-print.xiangru.uk
# prebuild hook (gen:shared) 自动跑;需要 ../lab-management-system-shared 存在。
# 用 npx vite build 而非 npm run build（= tsc --noEmit && vite build）：
# Linux 上 npm install 对 file:../lab-management-system-msw 建 symlink，
# tests 的 dynamic import 链（setup.dom → @lab/msw/node → handlers-array →
# handlers-extra → 'msw' lib）在 sibling 真路径下解析不到 node_modules →
# TS2307 → 118 条 TS7006 连锁（v0.2.8/09/10 三次踩坑）。类型检查由 CI
# test job 的 npm ci（packed copy 形态）+ tsc --noEmit 对同一 commit 全量
# 覆盖，镜像构建只管产物。
RUN npx vite build

# ---------- Stage 2: runtime ----------
FROM nginx:alpine AS runtime

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]