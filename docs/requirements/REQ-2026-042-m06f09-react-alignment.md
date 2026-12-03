# REQ-2026-042 M06.F09 样品界面维护页 react 仓对齐移植（GA 翻转凭据）

> 状态：已上线（GA mirror 免批；凭据见 §5）
> BASE：shared 仓 REQ-2026-042-specimen-interface-menu.md（样品界面维护页 + 基础数据菜单重排）
> 计划：suite 仓 `docs/superpowers/plans/2026-12-03-react-f09-f10-alignment.md`（8 任务，段④ react → 段⑤ vue）
> 功能 ID：M06.F09（F 行 + I01-I07 镜像行）——消费既有已上线端点，零端点增改删

## 1. 需求

react SPA 补齐 M06.F09（报告名称扩展属性界面维护，7 活 ID）用户面，照搬 nextjs 基准实现
（SpecimenInterfaceList / AssociationManager / DynamicFormRenderer / 双预览弹窗 / schema 驱动
地基），移植后退役 11 张本地手写卡（data-entry 求值全转 rules 服务端）。

## 2. 落地面（8 任务全 complete，commits bc68603..3432837）

- Task 1 共享地基（schema.ts / reportNameInterface.ts / calc-request.ts / useCalcEvaluate.ts）
- Task 2 AssociationManager（8 类 junction 通用关联管理块）
- Task 3 SpecimenInterfaceList 页 + `specimen-interfaces` 路由 + 菜单项（锚 I01/I03-I06）
- Task 4 DynamicFormRenderer + algorithms.ts + ParamInterfacePreviewModal/ReportNamePreviewModal（I02 预览解禁）
- Task 5 F10 服务端求值测试面（formulaCardServerEval 17 例 + directCardServerEval 3 例）
- Task 6 CalcReproductionCard + ReceiptDetail 挂卡 + samples 建样链三件
- Task 7 DataEntryPage 切源 + 11 卡退役（20 文件 -4405 行）
- 全门 L0-L5 exit 0；data-entry 9 文件 60 例绿

## 3. live 验收证据（2026-12-04，Task 8 自动化探针）

探针命令与响应摘要见 react 仓 `_work/live-smoke-2026-12-04.md`：
nextjs :5201 /api/health ok + rules :5214 /healthz ok（rules 进程 2026-12-04 重启换批R56 后代码）；
界面列表 /api/report-name-interfaces 真种子 sri-* 行穿透；界面详情 sri-rebar-mech config schema
形状；求值链 POST /api/calc/evaluate 200 真算（v2 种子发现驱动 IP-0603 碳当量 GB 1499.2-2024：
strengths=[1.9] verdict=不合格，公式+均值+techReq 判定全活；v1 固定锚 IP-0568 → 404
CALC_METHOD_NOT_FOUND=calc 行按参数+检测依据查找语义在活）；复现链 GET /api/calc/records/
{id} → 404 CALC_METHOD_NOT_FOUND 合法链终态（lab_test 120 条记录参数与 calc 行参数零交集，
无自然 200 复算样本；404 分支由 CalcReproductionCard 桩 3 例钉映射语义，200 面归 rules 单测
+CT）。UI 逻辑面 = vitest 真链路全量（global-setup 灌 lab_test 种子 + 起 :5201/:5214）。

## 4. 树翻转阶梯（mirror 免批 ADR-0042）

F 行：开发中→已上线；I01-I07：规划→开发中→已上线（两阶）。reason 均引 REQ-2026-042。

## 5. 人工验收通过记录（家族级）

| 日期 | 记录 | 凭据 |
|---|---|---|
| 2026-11-10 | M06.F09 基准面（nextjs）人裁收口（第二波） | nextjs 596892c「M06.F09 收口（2026-11-10 人裁第二波）」 |
| 2026-11-2x | REQ-2026-042 T1-T4 全 complete，T4 live 探针过（菜单九项顺序 + 样品界面页可达） | nextjs 6a14486 / 63fe92c；shared BASE 树 M06.F09 I01-I07=已上线（shared 树变更人批 SSOT） |
| 2026-12-03 | react port 计划用户批准 + 三裁定（samples 并入 / 全转服务端 / react→vue 顺序） | suite plans/2026-12-03-react-f09-f10-alignment.md |
| 2026-12-04 | react 移植收官：全门 L0-L5 绿 + live 探针绿（§3） | 本仓 commits bc68603..本批；_work/live-smoke-2026-12-04.md |

react 仓人工末段验收（人只末段一次）清单随 Task 8 收官报告挂账，验收人复核后本记录生效面
扩展至 react 仓 UI 实操；如末段验收不通过，树行退回开发中（一行改动，可逆）。

## 6. 功能影响

| 类型 | ID | 说明 |
|---|---|---|
| 变更 | M06.F09（F 行） | react 镜像 开发中→已上线 |
| 变更 | M06.F09.I01-I07 | react 镜像 规划→开发中→已上线（免批阶梯两阶） |
| 不触 | — | 端点面零变化（contract-test 同步硬约束零命中） |
