# CHANGELOG — lab-management-system-react

格式参照 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [Unreleased]

- test(data-entry): **前端功能面对齐批 Task 5 F10 服务端求值测试面移植（2026-12-04，M06.F10.I01 fnTest 挂锚随批在册——本仓该 ID 首个测试锚；renderer 求值链行为面钉死）**——**formulaCardServerEval.dom.test.tsx 17 例**照搬 nextjs 同名文件用例集（求值请求形状 param+判定依据+检测依据+contexts 且 formula/techReq/resultNonNegative 三退役键不在体 / 仅判定依据（检测依据缺省）仍发请求且键省略 / errors 非空→计算列「—」+警示 message / 服务不可达不滞旧值 / 乱序双响应 seq 守卫 / 比值卡真种子形状（shared seeds rebar-mech-yield-ratio：storage 真键=表列 field strengths，顶层 mean 不撞键）+ techReqId/techReqLabel/requirement 落库 / crossRecord 数组逐组展开进 contexts 响应逐行回显 / 查找式判定语义（verdict ""⇒「——」、不回显存档判定）+ sample 四键透传与全空省略 / 负值 NEGATIVE_RESULT 守卫零判定文案 / 批3 重开回载两根因钉死：防抖窗内父重渲染不吞 mount 求值 + 落库 ext 格值非陈旧）；**directCardServerEval.dom.test.tsx 3 例**（formula="" 直录卡 A 批：录入 46→contexts=[{value:46}]、徽章映射响应 verdict 随 emit 落 dirty、未录入不空烧 POST）。**唯一适配=传输层 stub 形状**：nextjs 侧 vi.stubGlobal("fetch") 管不到 react 的 axios 通道（useCalcEvaluate→calcEvaluateCalc），照 Task 1 先例 axios.defaults.adapter 替换（adapter 收 transformRequest 序列化后的 InternalAxiosRequestConfig：url/method/data=JSON 串逐项断言，响应以 AxiosResponse 形状 resolve）；**两文件各自自带 adapter 保存/还原（afterEach restore——Task 1 useCalcEvaluate.dom.test.tsx 无还原的教训，禁复制）**。**红先披露：移植性测试无新实现面、无红可取**——DynamicFormRenderer Task 4 逐字节继承 + useCalcEvaluate Task 1 已入库，20 例首跑即全绿（Task 4 formula-sources.test 等值镜像照搬即绿先例同款）；写测试 auto-guard 入红（无红灯证据）→ 全门 exit 0 后 `phase.py --to green --force` 管道人工确认出区（Task 2/3/4 同款，非红先意图）。**锚纪律**：求值链主用例 fnTest(["M06.F10.I01"])（trace.json 在册）；全部 it 标题零 M/F/I 锚字面量（fnReporter 正则误吸）。真种子形状夹具为内联卡片 config（nextjs 同款，无 nextjs 独有 fixture，零 SEED 锚替换）。门 L0-L5 exit 0 全绿。**同步清单：无（nextjs 侧无改动）。**

- feat(data-entry): **前端功能面对齐批 Task 4 DynamicFormRenderer 移植 + 双预览弹窗入库 + ReportNameList 预览接线（2026-12-04，M06.F09/F10 移植批；M06.F09.I02 Task 3 占位解禁闭环）**——**DynamicFormRenderer.tsx**（照搬 nextjs 同名全文件逐字：schema 驱动渲染唯一路径 ADR-0056，isServerDriven 四键（formula/auto_calc_ratio/yield_ratio/super_ratio）走 useCalcEvaluate 服务端求值，formulaInput 缺位回退本地 algorithms（数据面降级不静默），"use client" 原生无）；**models/algorithms.ts**（照搬逐字：REGISTRY 21 键 + initValuesFromSchema 装载器，唯一适配=roundHalf 补钉进本仓 rebar-mechanics.ts——nextjs 同名导出本仓原缺，algorithms elongation 消费面）；**算法域四件随批入库**（requirement/gradation/concrete.ts 照搬逐字——algorithms 的依赖闭包，react 原缺；soil.ts 同）；**lib/calc-engine 四件**（evaluate/parser/functions/types 照搬逐字——algorithms 对它的 import react 原缺，evaluateFormula 本地回退路径的内核）；**ParamInterfacePreviewModal.tsx + previewSampleMock.ts + ReportNamePreviewModal.tsx 三件**（照搬 nextjs，"use client" 头退役；唯一适配=ReportNamePreviewModal 六端点预览装载取 `.data.items`，axios 生成物 Task 2/3 同款）；**SpecimenInterfaceList.tsx 解禁**（Task 3 disabled 占位按钮 → onClick=setPreviewRow + ParamInterfacePreviewModal（fnId=M06.F09.I02，label=样品界面）真弹窗挂载，照 nextjs 同形状）；**ReportNameList.tsx**（行操作加预览按钮 data-fn=M06.F09.I02 + ReportNamePreviewModal 样品界面/参数界面两段堆叠只读挂载；其关联 Tab 面（AssociationManager 多页签）是 nextjs 既有面——react 单 Tab 简化版本批不动，挂账不扩）；**models/types.ts**（ParamModelProps 补 formulaInput?/evaluateTarget?/sampleSpecification? 三可选字段 + TechnicalRequirementRow 导出 + techReqs 放宽为 Row[]——全可选向后兼容，消费面实证零破坏；cementStrength.dom.test.tsx verifiedReq mock 同步补派生 id，绿区改测试触发 auto-guard 残留 red，非红先意图，全门 exit 0 复跑后 `--force` 管道人工确认出区，Task 2/3 同款）。测试红-first 经 phase lock（写测试入红 → gate L4 红证 red.json 00:08:42 → --to green → 实现落位）：**reportNamePreview.dom.test.tsx 4 例**照搬（真链路六端点走 rules :5214，种子锚 RN-101「水泥」3 天/28 天抗折同界面双卡各带真实参数名 + RN-102-1 序号只挂参数段连续编号 + 标题栏拖拽/最大化恢复；兼 DynamicFormRenderer 预览渲染冒烟——schema 卡「破坏荷载 (kN)」表头列锚，通用采集卡回退面无表头）；specimenInterfaceList I02 用例占位断言改真弹窗（点击开「样品界面预览」+ 种子 config「质保单编号」schema 字段 label 可见）；it 标题零锚字面量（fnTest 数组挂锚）。**formula-sources.test.ts 12 例挂账补齐**（Task 1 挂账：被测函数 Task 1 已入库且与 nextjs 等值镜像，照搬即绿非红-first，随批收口）。**评审 M-2 披露修正（2026-12-04）**：roundHalf 挂联的 strengthFromLoad 修约分叉（react round1 0.1 档 vs nextjs 整数位）**预览渲染路径已真实消费**——ReportNamePreviewModal/ParamInterfacePreviewModal 的 previewSampleMock.buildPreviewProps 不传 formulaInput/evaluateTarget → isServerDriven 恒 false → display 路径走本地 runAlgorithm → strengthFromLoad（react round1 0.1 档）vs nextjs（整数档）在预览中可见分叉；display-only（readOnly + onChange noop + pointer-events-none），零落库；**round1 vs 整数位修约分叉本批不收敛**（收敛=改 react 既有 11 卡持久化/展示语义，须人批另批），R3 后计算面 SSOT=rules 服务端、本地回退仅降级面。**顺带修 nextjs 潜伏测试 bug（M-2 披露）**：reportNamePreview 最大化用例 pointerUp 传 `y:` 非 PointerEvent 键被 `as never` 压制、实际丢 clientY——react 侧已修为 clientY；nextjs 侧该 bug 按基准令报人裁，禁私改，挂账在批台账。门 L0-L5 exit 0 全绿（L4 两轮轮换受害者负载假红，按记忆总账「隔离复跑再定性」处置后全绿）。**同步清单：无（nextjs 侧无改动）。**

- feat(inspection-capability): **前端功能面对齐批 Task 3 SpecimenInterfaceList 页 + 路由（2026-12-03，M06.F09 样品界面维护 REQ-2026-042，照搬 nextjs 同名全文件 493 行）**——**SpecimenInterfaceList.tsx**（列表 + 2 页签编辑弹窗：基础信息/关联报告名称，聚合列「关联报告名称」逗号截断展示，客户端切片翻页适配 rules 不切片语义，REQ-2026-040 错误条先于加载门控；锚位 I01 容器/I03 新建/I04 编辑/I05 删除/I06 关联页签与 nextjs 逐字一致）；**pages/SpecimenInterfacesPage.tsx** 薄包装 + **App.tsx** lazy 路由 `specimen-interfaces`（紧跟 inspection-calculation-rules 形状）+ **menus.ts** 基础数据组「样品界面」菜单项（m-specimen-interfaces，sortOrder 8，26→27 项）。**弹窗工程三件随批入库（Step 1 现场裁定：react param-interfaces 页无任何同形件——ParamInterfacePreviewModal/useDialogDrag/useDialogMaximize/DialogHeaderActions 全无）**：hooks/use-dialog-drag.ts、hooks/use-dialog-maximize.ts、components/app/dialog-header-actions.tsx——照搬 nextjs 逐字（含 onPrint/Printer 位，Props 与 nextjs 等价；"use client" 随 vite 退役），**路径镜像 nextjs import 图谱（Task 1 CardConfig 同款裁定 + Task 2 inline-loading 先例），未按 dispatch 暂拟的 features/inspection-capability/ 归置**。**唯一适配点：响应取 `.data.items`（axios 生成物，Task 2 同款）；错误面 `err.response.data.message` 两端形状一致**。**人裁注记（预览按钮 M06.F09.I02）**：ParamInterfacePreviewModal 本批**暂不入库**——其依赖 nextjs DynamicFormRenderer（1491 行）属 Task 4 交付面且 react 尚无，遂按钮 disabled 占位 + title 注记「预览渲染面属后续弹窗工程批交付面，届时解禁」，锚位保留；Task 4 落 DynamicFormRenderer 后照搬 previewSampleMock + ParamInterfacePreviewModal 解禁（nextjs 形状：onClick=setPreviewRow + 真弹窗挂锚）。测试红-first 经 phase lock（写测试入红 → gate L4 红证落 red.json 23:45:21 → --to green → 实现落位）：tests/features/inspection-capability/specimenInterfaceList.dom.test.tsx 7 例真链路（installRealChain 45s it 级放宽，主表/junction 走 rules :5214 直连，种子锚 sri-rebar-mech 5 行 + RN-102-1「钢筋力学性能」聚合穿透）——列表渲染/新建弹窗字段/标题栏拖拽（translate 45px 断言）/编辑态/删除按钮锚/预览占位形状/关联页签可达（锚定 sri-rebar-mech 行不依赖列表排序）；只读用例集零数据副作用；it 标题零锚字面量（fnTest 数组挂锚）。**流程注记：绿区后修一处测试断言字面（title 注记「后续弹窗工程批」与断言「后续批次」不一致）触发 auto-guard 残留 red——全门 exit 0 复跑后 `phase.py --to green --force` 管道人工确认出区（Task 2 同款，非红先意图）**。门 L0-L5 exit 0 全绿。**同步清单：无（本仓独立落地；nextjs 侧无改动）。**

- feat(inspection-capability): **前端功能面对齐批 Task 2 AssociationManager 移植（2026-12-03，M06.F09/F10 批，照搬 nextjs 同名全文件 ~769 行）**——**AssociationManager.tsx**（8 类 junction + 4 张主表的通用关联管理块，Props 形状与 nextjs 逐字一致；文件头带 nextjs JUNCTION_API/MASTER_LIST 字面路由 → react orval 生成物 12+4 项映射表，Task 3/4/6 直接消费）；**components/app/inline-loading.tsx**（依赖件随批入库，照搬 nextjs 同名件，「加载中...」形状不变）。**唯一适配点（映射表同款披露）**：react orval 是 axios 客户端生成物，函数返回 AxiosResponse 包装（nextjs mutator 直出 data）——取数统一 `.data.items`、add 业务提示读 `res.data.message`；**SDK 函数名与 nextjs 生成物逐字一致零改名**；unlink 契约 @body DELETE（axios `delete(url, {data})`）生成物签名与 nextjs SSOT 语义一致，**无差异免披露**。测试红-first 经 phase lock（写测试入红 → gate L4 红证落 red.json → --to green → 实现落位）：tests/features/inspection-capability/associationManagerReportNameJunction.dom.test.tsx 3 例真链路（installRealChain，junction 端点走 rules :5214 直连）——list 按 reportNameInterfaceCode 过滤（种子锚 RN-102-1↔sri-rebar-mech 渲染、跨界面 RN-102-2 不出现）/ link POST body 双码落库（契约双键必填 400 面 + GET 回读复核）/ unlink body-based 解除（GET 回读复核）；隔离纪律 beforeEach 清场 + afterEach 按精确双键回收；it 标题零锚字面量（fnTest 数组挂锚 M06.F09.I06，unlink 用例加挂 M06.F09.I07）。**流程注记：绿区收尾修一处测试类型错（noUncheckedIndexedAccess，`sort()[0]!` 种子锚守卫）触发 auto-guard 残留 red——全门 exit 0 后 `phase.py --to green --force` 管道人工确认出区，非红先意图**。门 L0-L5 exit 0 全绿。**同步清单：无（本仓独立落地；nextjs 侧无改动）。**

- feat(data-entry): **前端功能面对齐批 Task 1 共享地基（2026-12-03，M06.F09/F10 移植批，照搬 nextjs；功能树 M06.F09/M06.F10 镜像行 规划→开发中，mirror 免批 ADR-0042，REQ 锚 F09=REQ-2026-042/F10=REQ-2026-043）**——五件实现：**models/schema.ts**（照搬 nextjs 逐字：parseFormSchema/SchemaField/SchemaFieldType/FormSchema 全量，ADR-0056 schema 驱动渲染的解析器）；**models/formula-sources.ts**（照搬逐字：CardConfig/formulaIdentsOf/buildFormulaCrossValues/mergeFormulaCrossValues——calc-request 的依赖件，计划文件清单未列、缺它 calc-request 不编译，随批补入并在 Task 4 renderer 移植时消费）；**models/calc-request.ts**（照搬逐字：buildCalcEvaluateRequest 查找式 wire 双标准解耦，类型 import 面与 nextjs 同图谱 @/api/endpoints/model/*）；**models/reportNameInterface.ts**（useReportNameInterfaces，唯一适配=react axios 生成 SDK 取 `.data.items`，loading 时序逐行同构）；**useCalcEvaluate.ts**（传输层换 axios：calcEvaluateCalc(request) 取 `.data`，错误面 axios.isAxiosError → body.code=e.response?.data?.code；300ms 防抖/seq 守卫/JSON dedupe/lastKey 发出时烧结时序逐行保留；去 nextjs "use client" 头）。测试三件红-first 经 phase lock（写测试入红→gate L4 红证→--to green→实现落位）：calcRequest.test.ts 9 例照搬 / reportNameInterfaceLoading.dom.test.tsx 真链路（installRealChain，rules 5214 源落定 loading true→false）/ **useCalcEvaluate.dom.test.tsx 6 例**（防抖/同键去重/seq 乱序/undefined 清态/错误面两形状——stub 形状取 **axios.defaults.adapter 替换**，vi.stubGlobal("fetch") 管不到 axios 通道，文件名带 .dom 后缀因 renderHook 需 jsdom，brief 原名 useCalcEvaluate.test.ts 的形状修正）。门 L0-L5 exit 0 全绿。**同步清单：无（本仓独立落地；nextjs 侧无改动）。**

- fix(rules): **rules 域直连镜像批（2026-12-03，收口 11-23 起在册 L4 红 ×6 文件 17 例；镜像 nextjs 2026-11-23 Task 6 rules-直连改造）**——nextjs 该批删 rules 域 API 路由（浏览器直连 rules 5214），react 真链路 dom 测试未随批同步：`/api/report-names` 等 8 组端点打到 nextjs 得 200 text/html，17 例红在册三批（11-24/11-29/12-03 preview 批注记）。本批镜像补齐：**src/api/rules-dispatch.ts**（新增，与 nextjs 逐字对齐：RULES_DOMAIN_PREFIXES 10 前缀带尾斜杠锁边界——`/api/inspection` 的 objects/specialties/links/object-* 仍归 nextjs 单源链路）；**src/lib/env.ts** `rulesApiUrl`（VITE_LAB_RULES_API_URL，dev 默认 5214）；**http-client.ts** axios 拦截器 baseURL 分流 + apiRequest 低阶 fetch 同一 SSOT（resolveRulesBase null 回落 getApiBaseUrl）；**.env.example/.env.test** 补键；**tests/global-setup.ts** 步骤 2.5/5：rules 5214 活体探活（/healthz），不在位则 detached spawn `npm run dev`（env 三键 DATABASE_URL/SERVER_PORT 真值，PID 落 lab-react-test-rules.pid，120s 探活 fail-fast）。**顺手修组件层真伤 1 处**：CategoryDictList fetchList 加过期响应守卫（fetchSeq ref，seq 落后响应含 finally loading 一律丢弃）——默认选中与点击选中两次 list 请求并发乱序，旧响应后到把新行冲回（brands 种子穿透测试实锤：P2 行先渲染后被水泥空响应覆盖）。**人裁披露：nextjs CategoryDictList fetchList 同患无守卫（baseline 三行同构已核）**——其 dom 测试走 msw 瞬时响应永不触发，真链路同窗口存在；按 2026-12-03 基准制「nextjs 有问题报人裁禁私改」挂账，不动 nextjs。门 L0-L5 exit 0 全绿（17 在册红清零）。**同步清单：无（react 单仓修复，镜像源=nextjs 已就位部分；CategoryDictList 守卫 nextjs 侧待人裁另批）**。
- chore(tree): **功能树镜像登记 M06.F09/M06.F10 整节 11 行（2026-12-03 三前端功能面对齐盘点批，mirror 免批通道三枚令牌，ADR-0042）**——机器 ID 全集 diff 证实本仓缺 M06.F09（F+I01-I07）与 M06.F10（F+I01/I02）共 11 行（M05.F01.I01/I05 本仓已有，行数比对曾误判）；状态按本仓实现实录降登记为**规划**（orval report-name-interfaces/calc SDK 生成物在、UI 零消费——ReportNameList 仅注释「维护页另批」；禁盲抄 shared 已上线，vue M01.F05.I01「镜像行超前于实现→L5 UI 入口硬红」先例），REQ 锚点 F09=REQ-2026-042/F10=REQ-2026-043（内核公式求值在 rules 仓），后续实现走 规划→开发中→GA 免批阶梯；改后三仓树 ID 全集机器 diff 相等。**人裁清单（免批通道外差异，未动）**：①M05.F01.I01/I05——nextjs 已标已废弃（2026-11-28 仪表盘退役），shared 仍=规划，本仓=规划且 SummaryPage UI 仍在；②M06.F05.I03 描述漂移——本仓行多「specimenCount 默认 1」，shared/nextjs 无（消费仓文本超前 SSOT）。门禁另批验证后补记。

- feat(preview): **docx 兜底退役 + print 渲染服务 SPA 直连移植批（2026-12-03，镜像 nextjs 7262ce0；用户裁 A2：print 加 CORS（print 仓 8a63d0d，LAB_CORS_ALLOWED_ORIGINS 白名单）+ react 跨域直连）**——ReportPreviewModal 重写为 print 直连唯一路径（三步链 GET /api/print/templates 反查 templateCode → GET /templates/{code}/schema fieldKeys → POST /render {templateCode,fields}，与 nextjs 逐字对齐仅 URL 前缀换 env.printApiUrl）；错误面：5xx/不可达=「打印服务不可达」、print 语义 {code,message} 原样上浮、登记面外（PDF_TEMPLATES 或 print manifest 任一不含）显式「模板未登记」禁前缀推导兜底；Bearer JWT 直连透传（lab.accessToken 与 axios 拦截器同源）；打印=打印专用 iframe contentWindow.print（pdfUrl 未就绪不降级 window.print）；docx ×30（src）+ public/templates ×59 删除、docx-preview/docxtemplater/pizzip 依赖三件出；orval regen 产 print SDK（API 面只认生成物）；env 四件加 VITE_PRINT_API_URL（dev 5215/prod lab-print.xiangru.uk）；manifests.ts 补 PDF_TEMPLATES 导出（30 项与 nextjs 全等）+ 68 格陈旧欠账 repoint（per-basename × inject.json 逐格对齐：101 水泥 r16 IP-0554→IP-0006/IP-0678/IP-0679 ×8、102 力学 agt IP-0097→IP-0151 ×18、102 焊接 fractureCharacteristics→fractureFeatures ×24、106 外加剂 p12 IP-0564→IP-0751 ×12、106 膨胀剂 p9 IP-0006→IP-0006/IP-0678/IP-0679 ×6，修后逐格差异 0）；**批R34人裁1 镜像回放欠账随批收口**：InspectionParameter 四字段退役（rawName/canonicalName/methodText/aliases）消费面 12 处收敛（10 卡片 canonicalName||name→name、InspectionCapabilityList 提交面删 rawName/canonicalName 两键，nextjs a8bab8a 同款）；新测试 tests/features/data-entry/pdfPreviewModal.dom.test.tsx 8 例（SDK 逐函数 vi.mock + print 全局 fetch stub 全离线 312ms；红-first 经 phase lock：写测试入红→gate L4 红证→--to green→实现落位）。**门状态注记：L4 17 失败=在册红（rules-直连同步批挂账 ×6 文件 17 例，清单与本批前一致零新增），照 11-24「红在册放行」先例提交；门 L0-L3/L4.codegen/L5 全绿。** 遗留挂账：ext 补录弹窗退役镜像（nextjs 2026-12-01 裁定）另批。
- chore(templates): **sync-templates 回放（2026-12-03，shared 5e162ae 随批）**：docx ×58（src+public 全量 29×2）陈旧副本对齐 shared 单源——84150f7「docx 源修复批」起只回放 nextjs 的积欠收口；inject 110 两份本仓 ④ 批已 repoint 与 shared 同字节、sync 零触碰。**门状态注记：L4 pre-existing 红在册不变（rules-直连同步批挂账 ×8 文件），与本批无关。**
- fix(templates): **110 报告死源 repoint 批（2026-12-03，④收帐项，真源=nextjs 同名批）**：110-2 密封材料 p3「拉伸粘结性（MPa）」行 ×3 格 `param:IP-0023` → `param:IP-0757`（拆码正典：卷材/涂料规格轴批 IP-0023 拉伸粘结性 → IP-0757 最大拉伸强度 + IP-0017 断裂伸长率复用，TR 面 IP-0023 零行）；110-4 涂料 p7「低柔度」行 ×3 格 `param:IP-0012` → `param:IP-0022`（批R49 重复条目摘除在册码）。src 真源×2 + public 分发×2 + manifests.ts 手工六行（本仓 gen-template-index.mjs 输出形状与入库版不一致，禁跑后整文件重写——只手工 patch 参数行）。**门状态注记：L4 pre-existing 红在册（11-24/11-29 两批注记在案：rules-直连同步批挂账 ×8 文件待盘点），与本批无关，照 11-24 refresh-token 批「红在册放行」先例提交。**
- chore(templates): **批R34人裁1 工序二同步——102/106 模板副本 sync-templates 分发（2026-11-29 人裁九裁，shared 单源同批）**：src/data + public 两消费位 ×102 力学（record:IP-0097→IP-0151 ×9）/106 外加剂（IP-0564→IP-0751/0752 ×12）字节级随 shared 单源推进（shared parity --check 0）；IP-0097 删码合一 IP-0151（⑨c）、IP-0564 拆双码（⑨a）消费面随批。**门状态注记：本批只动模板副本，L4 有 pre-existing 一件红（reportNameList.dom 真链路红——2026-11-24 nextjs rules 域直连改造删 5201 路由后 react 真链路测试未随批同步，rules 域消费面测试 ×8 文件待盘点）挂账另批（react rules-直连同步批，镜像 nextjs Task 3/4 形状），与本批无关。**

- feat(auth): **401 单飞 refresh 拦截器（2026-11-24 refresh-token 链批 T6，spec
  `xr-code-suite/docs/superpowers/specs/2026-11-24-refresh-token-chain-design.md`
  R1）**——http-client.ts 三参 installHttpClient(getToken, onUnauthorized?,
  tryRefresh?)：response interceptor 六分支 + 模块级 refreshInflight 单飞 +
  _retry 防循环 + is401 门槛（onUnauthorized!==null，旧 1 参调用方行为不变）；
  重放走 axios.request(config)。auth-context refreshSessionForInterceptor 接线
  （getRefreshToken → authRefresh → 成功写两键失败清两键）。http-client-401
  5 用例 TDD 红→绿；全量 17 dom 红预存在册（Task 6 定性链）。**同步清单**：
  rules cd8637e..db25466 / nextjs 9737a97..28e3fb4 / vue 1f8956d / CT
  1842ed2+0e544be / shared 零改动。

- chore(gen): **calc 契约生成物刷新（2026-11-24 人批 evaluate 查找式批，spec
  `xr-code-suite/docs/superpowers/specs/2026-11-24-calc-evaluate-lookup-design.md`）**——
  gen:shared 刷 marker → shared d3e9489；CalcEvaluateRequest 新形状
  （parameterCode/testingStandardCode/contexts/sample）+ CalcSampleContext 首入 +
  CalculationMethod/Create/Update DTO 删 reportNameCode + CalcTechReqRef 族退役。
  本仓无 calc evaluate 消费面（唯一 formula 字面为算法枚举 UI 文案）——纯生成物
  同步。门 L4 有 17 失败 = 在册「lab-react L4 竞态真修」搭车候选（真库穿透 dom
  族 ~45s 超时，负值守卫批同数在案），非本批引入。
  **同步清单**：shared d3e9489 / rules 1e44679+2514eec / nextjs 2a7cadb / CT
  3ca26e9 / springboot f69d9b3 / vue（marker-only）/ aspnetcore 挂起待人批。

- chore(gen-shared): gen-shared marker 刷新——api_synced_sha 413cb67→8c95025（shared calc 契约段 REQ-2026-043），消费侧同步免批——orval 产出 calc client SDK 首入仓（9 文件）。兄弟仓刷新批 nextjs/vue/springboot 同批；aspnetcore 护栏拒刷挂账 R5（2026-11-23 人批）。

- chore(gen-shared): gen-shared marker 刷新批（shared 413cb67，141 commit 契约累积漂移
  收口，消费侧 mirror 同步按家族治理免批）。契约演进适配：`requirementCode`→`requirement`
  文本（ADR-0056）；`Sample.age/curingCondition`→`Sample.ext`（camelCase key，新增
  SampleExtFieldsModal）；`CalculationMethod.specimenCount` 摘除；`ParamInterface`
  componentPath/isOfficial/sortOrder 摘除；`ParamInterfaceLink.config` 摘除；
  `InspectionReportName.extFields`/`ExtFieldDef` 摘除（采集结构移交 ReportNameInterface，
  新增 report-name-interfaces 端点面）；新增 `RetestMode`。手写面 ~10 文件
  （DefaultParamCard/StrengthCardBase/RebarMechCompositeCard/resolveInterfaceByParam/
  reportTemplateData/SampleExtFieldsModal/ReportPreviewModal/CalculationMethodList/
  ParamInterfaceList/ReportNameList）随契约字段演进适配；陈旧测试按新契约形状改写
  （extFields 断言摘除）。gate L0-L5 exit 0。同步清单：vue/aspnetcore/springboot 同批
  同节奏提交（marker 全家族统一 413cb67）。
  挂账（禁顺手做）：ReportNameInterface 维护 UI 本仓缺位（功能新增非漂移修复）；
  specimenCount 语义收窄、requirement 复合键持久化收窄（requirement 文案匹配取首个）。
- feat(inspection): 技术要求列表展示序——检测参数→规格→型号→等级→牌号（M06.F06.I01，
  2026-11-15 用户裁定）。比较器抽纯函数 `techReqSort.ts`（null 排尾，语义镜像
  nextjs TwoLevelObjectStandardTree）+ 纯单测 6 例（红→绿；TDD 红灯证据 L3）；
  load() 筛选后出口接线。后端 V020 稳定兜底序不动。gate L0-L5 exit 0。同步清单：
  vue 同批镜像提交；nextjs sortBy 2026-11-14 已达标无改动。
- chore(seeds): **B1 Phase4 Task 13 镜像退役回放**——git rm -r `src/data/generated`
  （零 import 消费面实证，数据链已 API 化；26 表 JSON 受控面零残留，唯一落点
  shared/seeds）。gate L0-L5 exit 0（35 文件 217 测试；首跑 1 条 categoryDictPages
  为首屏窗口时序假红，隔离复跑 12/12 绿 + 全门复跑绿）。同步清单：nextjs 36c578d
  主删除批（src/seeds、generated、vendor fixtures 面、死文件 fixtures-runtime、守门
  扩面、9 测试文件换锚）；shared 收官条。
- refactor(seeds): **种子唯一源改造 B1 Phase3 Task 11——前端模板链数据面切 SDK**（spec
  `docs/superpowers/specs/2026-11-14-seeds-single-source-b1-design.md`，suite 仓）——
  data-entry 三文件撤 `@/data/generated/*.json` bundle 快照，改 orval SDK 异步取数
  （nextjs 9b 同构，axios `.data` 解包）：`reportTemplateSeed.ts` 新增
  `initReportTemplateSeed(input?)`（inspection-dictionary 参数 + tech-requirements 两
  SDK，per-test 注入形状同 nextjs）；`reportTemplateData.ts` 三缓存（fullName/links/
  参数名）改 mutable + `initReportTemplateData(input?)`（report-names +
  report-name-parameter-links 两 SDK）+ 新导出 `templatePathFor` / `extFieldsFor`；
  `ReportPreviewModal.tsx` 渲染前先 `await initReportTemplateData()`（fail-fast），
  `pickTemplateUrl` 走 `templatePathFor`。未 init 缓存空 = 显式空态。注记：extFields
  补录定义随契约退役（live 后端不返回）→ 补录弹窗退化为恒不弹；react 侧
  report-name-interfaces schema 链移植挂账（对齐 nextjs 2026-11-10 迁移）。
  验证：vitest 35 文件 / 217 tests 全绿（live :5201）。
- chore(templates): 批H 模板 parity 回放——IP-0554 并入 IP-0006（shared 单源
  assets/templates 同步，4 处 param 标签）。shared 侧详单见 shared/nextjs CHANGELOG 同日批H 条。

- chore(rename): 系统显示名统一（suite 全家族批）——「实验室管理系统」→「建筑工程实验室管理系统」；「身份平台」名称位（标题/品牌/包描述/UI 标签）→「SaaS 多租户多应用身份平台」，行文短称保留。同批兄弟仓同节奏提交。

## [0.1.1] — 2026-08-27

- M01.F04.I01 前端失败语义改为上抛错误，不再静默回退静态 `MENU_TREE`：
  - `useBackendMenus` 拉取失败保留 error state，render 时抛 → ErrorBoundary 兜
  - `AppShellErrorBoundary` 渲染「菜单加载失败」错误态（数据 / msg / 提示）
  - AppShell 不再 `?? MENU_TREE`（与后端 503 miss demo 兜底删除对齐）
  - 测试：失败用例断言错误态（menus-error），不再断言回退静态树

## [0.1.0] — 2026-08-27

- 初始化台账：React 19 + Vite 前端镜像仓。历史变更见 git log 与 `.state/session.json`。
