// AssociationManager（报告名称↔界面 junction）真链路测试——锚 M06.F09.I06（link）
// / M06.F09.I07（unlink）。
//
// 照搬 nextjs src/features/inspection-capability/AssociationManager.tsx 的移植批
// （2026-12-03 前端功能面对齐批 Task 2）：直接渲染 AssociationManager，props 形状
// 与 nextjs SpecimenInterfaceList「关联报告名称」页签逐字对齐
//（endpoint=/inspection-report-name-interfaces, parentParam=reportNameInterfaceCode,
// targetEndpoint=/report-names, targetParam=reportNameCode）。
//
// 真链路（msw 已拆）：installRealChain 后 junction 端点走 rules :5214 直连
//（src/api/rules-dispatch.ts 前缀分流；global-setup 保证 rules 活体）。三条断言面：
//   1. list 按 reportNameInterfaceCode 过滤——种子锚 RN-102-1↔sri-rebar-mech 渲染，
//      挂在 sri-mech-joint 名下的 RN-102-2 不出现；
//   2. link POST body 双码——契约 POST /links 两键必填（缺一 400），成功即双码
//      落地，再以 GET links 按界面过滤回读复核；
//   3. unlink body-based——契约 DELETE /links 是 @body 语义，组件移除后回读确认。
//
// 隔离纪律：junction links 落 PG（rules 服务 drizzle 写库），toggle/add 会在库内
// 残留关联行——beforeEach 兜底清场 + afterEach 回收测试自建的 pair（按精确双键），
// 保证种子锚关联态可复现。LINK_TARGET 由种子纯计算（首个未关联 RN），确定性。
import { describe, expect, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { fnTest } from "../../fn";
import { installRealChain } from "../../helpers/real-chain";
import axios from "axios";
import { AssociationManager } from "@/features/inspection-capability/AssociationManager";
import reportNamesSeed from "../../../../lab-management-system-shared/seeds/inspection_report_names.json";
import interfaceLinksSeed from "../../../../lab-management-system-shared/seeds/inspection_report_name_interface_links.json";

/** 种子锚界面：钢筋原材样品扩展属性（inspection_report_name_interfaces.json 首行）。 */
const PARENT = "sri-rebar-mech";
/** 种子层面已挂在 PARENT 名下的报告名称（inspection_report_name_interface_links）。 */
const SEEDED_ROW = "RN-102-1";
/** 种子层面挂在别的界面（sri-mech-joint）名下——跨界面行不得渲染。 */
const CROSS_IFACE_ROW = "RN-102-2";
/** toggle 目标：种子层面未挂 PARENT 的首个报告名称编码（纯种子计算，确定性）。 */
const LINK_TARGET = reportNamesSeed
  .map((r) => r.code)
  .filter(
    (c) =>
      !interfaceLinksSeed.some(
        (l) => l.report_name_interface_code === PARENT && l.report_name_code === c,
      ),
  )
  .sort()[0]!; // 种子锚：报告名称表非空且必有未关联行（失效会在用例内显式炸）

/** 按精确双键建立关联（测试内建 link 行 / 回收）。body 形态 = 契约 POST 语义。 */
function linkPair(code: string): Promise<unknown> {
  return axios.post("/api/report-name-interfaces/links", {
    reportNameCode: code,
    reportNameInterfaceCode: PARENT,
  });
}

/** 按精确双键解除关联（beforeEach 清场 / afterEach 回收）。契约 DELETE 是 @body。 */
function unlinkPair(code: string): Promise<unknown> {
  return axios.delete("/api/report-name-interfaces/links", {
    data: { reportNameCode: code, reportNameInterfaceCode: PARENT },
  });
}

/** 回读 PARENT 名下的关联 reportNameCode 集合（GET links 按界面过滤）。 */
async function linkedReportNameCodes(): Promise<string[]> {
  const res = await axios.get("/api/report-name-interfaces/links", {
    params: { reportNameInterfaceCode: PARENT },
  });
  return ((res.data?.items ?? []) as Array<{ reportNameCode?: string }>).map((i) =>
    String(i.reportNameCode ?? ""),
  );
}

// hook 级 30s：清场 DELETE 走 rules :5214 → 远程 PG 多 RTT（真链路延迟预算见
// tests/helpers/real-chain.ts 文件头）；下方 it 级 90s 档与 receiptsList 同源。
beforeEach(async () => {
  installRealChain();
  // 清场：toggle 目标 pair 若因上次异常中断残留在库内，先解除
  await unlinkPair(LINK_TARGET).catch(() => {});
}, 30_000);

afterEach(async () => {
  // 回收本测试产生的关联行（PG 不随测试复位）
  await unlinkPair(LINK_TARGET).catch(() => {});
}, 30_000);

function renderManager() {
  // props 与 nextjs SpecimenInterfaceList「关联报告名称」页签逐字对齐
  return render(
    <AssociationManager
      ariaLabel="关联报告名称"
      endpoint="/inspection-report-name-interfaces"
      parentParam="reportNameInterfaceCode"
      parentCode={PARENT}
      targetLabel="报告名称"
      targetEndpoint="/report-names"
      targetParam="reportNameCode"
      targetValueKey="code"
      targetTextKey="name"
      fnId="M06.F09.I06"
    />,
  );
}

describe("AssociationManager 报告名称与界面关联（真链路 rules :5214）", () => {
  fnTest(
    ["M06.F09.I06"],
    "关联列表：种子关联行按界面过滤渲染，跨界面行不出现",
    { timeout: 90_000 },
    async () => {
      renderManager();
      // 种子锚：RN-102-1↔sri-rebar-mech（shared 种子 inspection_report_name_interface_links）
      // 锚必须用「移除 ${SEEDED_ROW}」按钮（aria-label 带码，只存在于 junction 行）：
      // getByText(名称) 有双命中面——列表行 span + target 下拉 option（MASTER_LIST
      // /report-names 全量必含同名项）。下拉先到时唯一命中=option，waitFor 空话通过
      // 后行还没渲染 → 下行断言秒败（331ms 实录）；双双到位后恒 2 命中 → 30s 超时
      // （multiple 实录）。歧义锚过绿靠运气，2026-12-05 根修。
      await waitFor(() => {
        expect(screen.getByRole("button", { name: `移除 ${SEEDED_ROW}` })).toBeTruthy();
      });
      // list 门控：数据到达后不得再渲染「暂无关联」空态
      expect(screen.queryByText("暂无关联")).toBeNull();
      // 过滤面：挂在 sri-mech-joint 名下的 RN-102-2 不得出现（GET 只按
      // reportNameInterfaceCode 过滤，不串别的界面）
      expect(
        screen.queryByRole("button", { name: `移除 ${CROSS_IFACE_ROW}` }),
      ).toBeNull();
    },
  );

  fnTest(
    ["M06.F09.I06"],
    "添加关联：下拉选中后双码 body 落库并即时渲染",
    { timeout: 90_000 },
    async () => {
      renderManager();
      // 主表下拉加载完成后选中 LINK_TARGET（options 来自 /report-names 大页全量）
      const select = await waitFor(() => {
        const el = screen.getByLabelText("报告名称") as HTMLSelectElement;
        expect(el.querySelector(`option[value="${LINK_TARGET}"]`)).toBeTruthy();
        return el;
      });
      fireEvent.change(select, { target: { value: LINK_TARGET } });
      fireEvent.click(screen.getByRole("button", { name: "添加" }));
      // 契约 POST /links 两键必填（缺一 400）→ 201 即双码落地；
      // 行即时渲染（loadAll 回读）+ GET links 按界面过滤回读复核双码。
      await waitFor(() => {
        expect(screen.getByRole("button", { name: `移除 ${LINK_TARGET}` })).toBeTruthy();
      });
      await waitFor(async () => {
        expect(await linkedReportNameCodes()).toContain(LINK_TARGET);
      });
    },
  );

  fnTest(
    ["M06.F09.I06", "M06.F09.I07"],
    "移除关联：解除后行消失且后端已删",
    { timeout: 90_000 },
    async () => {
      // 测试内建 link 行：组件外 API 直接建关联，组件只负责解除面
      await linkPair(LINK_TARGET);
      renderManager();
      await waitFor(() => {
        expect(screen.getByRole("button", { name: `移除 ${LINK_TARGET}` })).toBeTruthy();
      });
      // 契约 DELETE /links 是 @body 语义（组件移除后 loadAll 回读）
      fireEvent.click(screen.getByRole("button", { name: `移除 ${LINK_TARGET}` }));
      await waitFor(() => {
        expect(screen.queryByRole("button", { name: `移除 ${LINK_TARGET}` })).toBeNull();
      });
      await waitFor(async () => {
        expect(await linkedReportNameCodes()).not.toContain(LINK_TARGET);
      });
    },
  );
});
