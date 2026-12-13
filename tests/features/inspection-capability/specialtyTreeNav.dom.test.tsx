// 检测项目/检测参数两页左树导航（1.B⑫ batch 3，镜像 lab-nextjs 5897007 正典）：
//   - objects 页左侧挂检测专项一级导航+计数（计数=该专项关联项目数；点击专项
//     经服务端 inspectionSpecialtyCode 过滤网格，再点已选中=清除回全部）；
//   - parameters 页左侧挂检测专项→检测项目两级树+节点计数（叶计数=该项目挂链
//     参数数、父=子叶之和；无关联项目落「未分类」兜底组；点击经客户端 junction
//     反查过滤网格）。objects 页不设未分类：该页网格是 5201 服务端真切片
//     （PAGE_SIZE=50），未关联项目无服务端过滤参数=假导航（正典同款挂账另裁）。
// 树形/testid 同构 CategoryDictList 两级树先例（tree-node-<code>/tree-count-<code>）；
// 挂页面既有数据 fn 锚（M06.F02.I01 / M06.F03.I01），不新造树 ID。
// 真链路基座同文件头注释；页脚「共 N 条」做窗口无关强断言（parameters 端点
// 实测回显不切片，全量 727 可达——2026-12-09 live 探针在案）。
import { describe, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { fnTest } from "../../fn";
import { installRealChain, SEED } from "../../helpers/real-chain";
import { InspectionCapabilityList } from "@/features/inspection-capability/InspectionCapabilityList";

vi.setConfig({ testTimeout: 120_000 });

// ———— 种子派生锚（真源 shared seeds，种子漂移鲁棒） ————
const specObjLinks = SEED.inspectionSpecialtyObjects;
const objParamLinks = SEED.inspectionObjectParameters;

/** 每项目挂链参数数（link 行去重，树叶计数同语义） */
const paramCount: Record<string, number> = {};
{
  const seen = new Set<string>();
  for (const l of objParamLinks) {
    const oc = l.inspection_object_code;
    const pc = l.inspection_parameter_code;
    if (!oc || !pc) continue;
    const k = `${oc}>${pc}`;
    if (seen.has(k)) continue;
    seen.add(k);
    paramCount[oc] = (paramCount[oc] ?? 0) + 1;
  }
}
/** 每专项关联项目数（objects 页树父计数） */
const memberCount: Record<string, number> = {};
for (const l of specObjLinks) {
  memberCount[l.inspection_specialty_code] =
    (memberCount[l.inspection_specialty_code] ?? 0) + 1;
}
const SP01 = SEED.inspectionSpecialties.find((s) => s.code === "SP01")!;
const sp01Members = specObjLinks
  .filter((l) => l.inspection_specialty_code === "SP01")
  .map((l) => l.inspection_object_code)
  .sort();
/** SP01 父计数=子叶参数计数之和（parameters 页两跳连通集） */
const sp01ParamTotal = sp01Members.reduce((s, o) => s + (paramCount[o] ?? 0), 0);
// 切换锚专项 SP07（2026-12-09 live 探针：其项目全在 :5201 首 50 窗口外，
// 「清除回全部」后该专项行消失=窗口无关的强断言；参数连通集 259 与 SP01 511 可分）
const SP07 = SEED.inspectionSpecialties.find((s) => s.code === "SP07")!;
const sp07Members = specObjLinks
  .filter((l) => l.inspection_specialty_code === "SP07")
  .map((l) => l.inspection_object_code);
const sp07ParamTotal = sp07Members.reduce((s, o) => s + (paramCount[o] ?? 0), 0);
/** 专项连通参数并集去重（过滤页脚语义——与树父计数「子叶之和」语义不同：
 *  跨对象共享参数时并集 < 和；正典两处语义如此分立，511 vs 386 实算在案） */
const unionParamsFor = (members: string[]): number =>
  new Set(
    objParamLinks
      .filter((l) => members.includes(l.inspection_object_code))
      .map((l) => l.inspection_parameter_code),
  ).size;
const sp01ParamUnion = unionParamsFor(sp01Members);
const sp07ParamUnion = unionParamsFor(sp07Members);
/** 目标叶：SP01 下首个挂链参数>0 的项目（P1：39 参数） */
const leaf = sp01Members.find((o) => (paramCount[o] ?? 0) > 0)!;
const leafParam = objParamLinks
  .filter((l) => l.inspection_object_code === leaf)
  .map((l) => l.inspection_parameter_code)
  .sort()[0]!;

beforeEach(() => {
  installRealChain();
});

describe("检测项目页左树（检测专项导航+计数）", () => {
  fnTest(
    ["M06.F02.I01"],
    "专项导航树渲染计数过滤与清除（真库种子穿透）",
    { timeout: 120_000 },
    async () => {
      render(<InspectionCapabilityList resource="objects" />);

      // 专项节点出现（现实现无左树 → 红）；树源异步晚于父节点（objects 全量+
      // links）——计数断言进 waitFor 吸收装载窗（树源未到时计数=0）
      const spNode = await screen.findByTestId(
        `tree-node-${SP01.code}`,
        {},
        { timeout: 60_000 },
      );
      expect(spNode.textContent).toContain(SP01.name);
      await waitFor(
        () => {
          expect(screen.getByTestId(`tree-count-${SP01.code}`).textContent).toBe(
            String(memberCount[SP01.code] ?? 0),
          );
          expect(screen.getByTestId(`tree-count-${SP07.code}`).textContent).toBe(
            String(memberCount[SP07.code] ?? 0),
          );
        },
        { timeout: 30_000 },
      );
      // 真种子 111 项目全关联 → 「未分类」兜底组不得凭空出现（正典：objects 页不设）
      expect(screen.queryByTestId("tree-node-__unlinked")).toBeNull();

      // 点击专项 → 网格过滤到该专项项目（服务端 inspectionSpecialtyCode 语义）
      fireEvent.click(spNode);
      expect(
        await screen.findByRole(
          "button",
          { name: `编辑 ${sp01Members[0]}` },
          { timeout: 30_000 },
        ),
      ).toBeTruthy();

      // 切换到 SP07 → SP01 行滤出
      fireEvent.click(screen.getByTestId(`tree-node-${SP07.code}`));
      expect(
        await screen.findByRole(
          "button",
          { name: `编辑 ${sp07Members.sort()[0]}` },
          { timeout: 30_000 },
        ),
      ).toBeTruthy();
      // rules 直连后回全量列表（家族正典不切片），切专项后的旧行随新响应在
      // 途而滞留一窗——null 断言进 waitFor 轮询吸收（锚不变，REQ-2026-044 批②）
      await waitFor(
        () => {
          expect(
            screen.queryByRole("button", { name: `编辑 ${sp01Members[0]}` }),
          ).toBeNull();
        },
        { timeout: 30_000 },
      );

      // 再点已选中专项 → 清除回全部（fireEvent.click 已在上面触发）。数据源
      // rules 直连后列表回全量（家族正典不切片）——旧断言「窗外行不回流」钉的
      // 是 nextjs 50 行切片语义，随批②摘面失效；翻转为一到全量后 SP07 行回归
      // 的正向断言（锚不变，REQ-2026-044 批②）。
      fireEvent.click(screen.getByTestId(`tree-node-${SP07.code}`));
      expect(
        await screen.findByRole(
          "button",
          { name: `编辑 ${sp01Members[0]}` },
          { timeout: 30_000 },
        ),
      ).toBeTruthy();
      expect(
        await screen.findByRole(
          "button",
          { name: `编辑 ${sp07Members[0]}` },
          { timeout: 30_000 },
        ),
      ).toBeTruthy();
    },
  );
});

describe("检测参数页左树（专项→项目两级+节点计数）", () => {
  fnTest(
    ["M06.F03.I01"],
    "两级树计数叶过滤专项两跳与未分类缺位（真库种子穿透）",
    { timeout: 120_000 },
    async () => {
      render(<InspectionCapabilityList resource="parameters" />);

      // 父节点出现（现实现无左树 → 红）；树源异步晚于父节点（objects 全量+
      // links 1082 行）——计数/叶断言进 waitFor 吸收装载窗
      await screen.findByTestId(`tree-node-${SP01.code}`, {}, { timeout: 60_000 });
      await waitFor(
        () => {
          // 叶计数=该项目挂链参数数；父=子叶之和（全量客户端归堆，切片截断必漏计）
          expect(screen.getByTestId(`tree-count-${leaf}`).textContent).toBe(
            String(paramCount[leaf] ?? 0),
          );
          expect(screen.getByTestId(`tree-count-${SP01.code}`).textContent).toBe(
            String(sp01ParamTotal),
          );
          expect(screen.getByTestId(`tree-count-${SP07.code}`).textContent).toBe(
            String(sp07ParamTotal),
          );
        },
        { timeout: 30_000 },
      );
      // 真种子全关联 → 未分类组不出现
      expect(screen.queryByTestId("tree-node-__unlinked")).toBeNull();

      // 点击专项父 → 两跳连通参数过滤（页脚=连通参数并集去重，窗口无关）
      fireEvent.click(screen.getByTestId(`tree-node-${SP01.code}`));
      await waitFor(
        () => {
          expect(screen.getByText(`共 ${sp01ParamUnion} 条`)).toBeTruthy();
        },
        { timeout: 30_000 },
      );

      // 切换到 SP07 → 连通集翻转
      fireEvent.click(screen.getByTestId(`tree-node-${SP07.code}`));
      await waitFor(
        () => {
          expect(screen.getByText(`共 ${sp07ParamUnion} 条`)).toBeTruthy();
        },
        { timeout: 30_000 },
      );

      // 再点已选中专项 → 清除回全量（727）
      fireEvent.click(screen.getByTestId(`tree-node-${SP07.code}`));
      await waitFor(
        () => {
          expect(
            screen.getByText(`共 ${SEED.inspectionParameters.length} 条`),
          ).toBeTruthy();
        },
        { timeout: 30_000 },
      );

      // 点击项目叶 → 该项目挂链参数（叶锚行真渲染）
      fireEvent.click(screen.getByTestId(`tree-node-${leaf}`));
      await waitFor(
        () => {
          expect(screen.getByText(`共 ${paramCount[leaf] ?? 0} 条`)).toBeTruthy();
        },
        { timeout: 30_000 },
      );
      expect(
        await screen.findByRole(
          "button",
          { name: `编辑 ${leafParam}` },
          { timeout: 30_000 },
        ),
      ).toBeTruthy();
    },
  );
});
