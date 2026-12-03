// SampleManagerModal（样品管理，归属接样单）真链路测试——锚 M03.F03.I03（创建样品
// POST /api/samples）/ M03.F03.I01（样品列表 GET /api/samples?receiptId=）。
//
// 照搬 nextjs SampleManagerModal 的移植批（2026-12-03 前端功能面对齐批 Task 6）。
// nextjs 侧同形测试（sampleDictDropdown/sampleLoadingGating）走 msw fixture；
// react msw 已拆——本文件走真链路（installRealChain，nextjs :5201 → lab_dev）。
//
// 种子锚：RECEIPT-FM-0106（receiving，category RN-105-2 → sri-concrete-impermeability
// 界面：ext schema = 养护条件 select（defaultValue 自然养护）+ 龄期 input）。
// 断言面：
//   1. 弹窗列出该接样单种子样品（列表穿透）；
//   2. 新建样品表单按 sri-* schema 渲染扩展属性（select 缺省=defaultValue）；
//   3. 保存真 POST 落库带 ext——以 GET /api/samples 回读 ext.curingCondition/age
//      复核（真链路下 POST body 断言只能走落库回读）。
//
// 表单 label 未与控件关联（无 htmlFor/aria，nextjs 同形状）——输入定位走
// label 文本所在 div 容器内的 input/select（nextjs 同形测试用 DOM 位置，此处
// 用容器语义等位）。
//
// 隔离纪律：新建样品落 PG——sampleCode 锁 WS-TEST-T6-EXT-1（不碰种子行
// YP-2026-F0106-01），beforeEach 清场 + afterEach 回收测试自建行。
import { describe, expect, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { fnTest } from "../../fn";
import { installRealChain } from "../../helpers/real-chain";
import { SampleManagerModal } from "@/features/samples/SampleManagerModal";
import { samplesDeleteSample, samplesListSamples } from "@/api/endpoints/samples/samples";

/** 种子锚接样单：receiving 态 + RN-105-2（→ sri-concrete-impermeability ext schema）。 */
const RECEIPT = {
  id: "RECEIPT-FM-0106",
  commissionCode: "WS-2026-F0106",
  categoryCode: "RN-105-2",
} as never;

/** 本文件自建样品锁定的编号（清场/回收都按这个精确值）。 */
const TEST_SAMPLE_CODE = "WS-TEST-T6-EXT-1";

/** 种子样品编号（该接样单名下唯一的非测试行，列表穿透锚）。 */
const SEED_SAMPLE_CODE = "YP-2026-F0106-01";

/** label 文本 → 同容器内的表单控件（label 无 htmlFor 关联的等位定位）。 */
function controlForLabel(labelText: string): HTMLElement {
  const label = screen.getByText(labelText);
  const box = label.closest("div")!;
  const control = box.querySelector("input,select");
  expect(control).toBeTruthy();
  return control as HTMLElement;
}

async function deleteTestRows(): Promise<void> {
  const res = await samplesListSamples({
    receiptId: "RECEIPT-FM-0106",
    page: 1,
    pageSize: 100,
  });
  for (const row of res.data.items ?? []) {
    if (row.sampleCode === TEST_SAMPLE_CODE) {
      await samplesDeleteSample(row.id).catch(() => {});
    }
  }
}

// hook 级 30s：清场 list + DELETE 走 :5201 → 远程 PG 多 RTT（真链路延迟预算见
// tests/helpers/real-chain.ts 文件头）；写用例 45s 档与 receiptsList 同源。
beforeEach(async () => {
  installRealChain();
  await deleteTestRows();
}, 30_000);

afterEach(async () => {
  await deleteTestRows();
}, 30_000);

describe("样品管理弹窗", () => {
  fnTest(
    ["M03.F03.I01"],
    "弹窗渲染接样单名下种子样品行（真库穿透）",
    { timeout: 45_000 },
    async () => {
      render(<SampleManagerModal receipt={RECEIPT} onClose={() => {}} />);
      await waitFor(() => {
        expect(screen.getByText("样品管理 — WS-2026-F0106")).toBeTruthy();
        expect(screen.getByText(SEED_SAMPLE_CODE)).toBeTruthy();
      });
    },
  );

  fnTest(
    ["M03.F03.I03"],
    "新建样品：扩展属性按报告名称界面 schema 渲染，保存真 POST 落库带 ext",
    { timeout: 45_000 },
    async () => {
      render(<SampleManagerModal receipt={RECEIPT} onClose={() => {}} />);
      // 首开等 sri-* 界面源（rules :5214）落定——扩展属性区出现后再取消重开：
      // openCreate 在点击时点读 extDefs 算缺省值（nextjs 同语义），真链路下
      // 立即点击会撞源未落定窗口（缺省值为空），重开一次取已加载态。
      fireEvent.click(await screen.findByRole("button", { name: "新建样品" }));
      await waitFor(() => {
        controlForLabel("养护条件");
      });
      fireEvent.click(screen.getByRole("button", { name: "取消" }));
      fireEvent.click(screen.getByRole("button", { name: "新建样品" }));
      // 表单打开后：扩展属性区按 sri-concrete-impermeability schema 渲染
      const curing = (await waitFor(
        () => controlForLabel("养护条件") as HTMLSelectElement,
      )) as HTMLSelectElement;
      expect(curing.tagName).toBe("SELECT");
      // schema defaultValue=自然养护 作为缺省值预填
      expect(curing.value).toBe("自然养护");
      const age = controlForLabel("龄期") as HTMLInputElement;
      expect(age.tagName).toBe("INPUT");
      fireEvent.change(age, { target: { value: "28d" } });
      // 样品编号锁测试专用值（不依赖自动编号，隔离确定性）
      const codeInput = controlForLabel("样品编号 *") as HTMLInputElement;
      fireEvent.change(codeInput, { target: { value: TEST_SAMPLE_CODE } });
      fireEvent.click(screen.getByRole("button", { name: "保存" }));
      // 真 POST 落库回读：ext 两键随创建写入（curingCondition 取 schema 缺省，
      // age 取输入）——POST body 带 ext 的真链路证明。
      await waitFor(async () => {
        const res = await samplesListSamples({
          receiptId: "RECEIPT-FM-0106",
          page: 1,
          pageSize: 100,
        });
        const created = (res.data.items ?? []).find(
          (s) => s.sampleCode === TEST_SAMPLE_CODE,
        );
        expect(created).toBeTruthy();
        expect(created!.ext?.["curingCondition"]).toBe("自然养护");
        expect(created!.ext?.["age"]).toBe("28d");
      });
    },
  );
});
