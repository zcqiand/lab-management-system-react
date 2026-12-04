// 数据录入页（EntryModal）服务端求值链（前端功能面对齐批 Task 7：卡片内核切源收口）。
//
// 页面级真链路用例：GET 全走真 nextjs :5201（真种子参数穿透——安装 real-chain
// 基座同 dataEntryPage.dom.test.tsx）；POST /api/calc/evaluate 与保存
// POST /api/test-records 在 axios.defaults.adapter 包装层拦截（记录请求体 +
// 回 fabricated 响应，零库写、判定确定）。包装层只拦这两个写面，其余委托
// 真适配器——列表/弹窗十端点全真。
//
// 种子锚（shared seeds，机器可验）：
//   - 接样单 WS-2026-F0003（data_entry，category RN-101，判定依据 [GB 175-2023]）
//   - 参数 IP-0548 细度（比表面积）：manual 计算方法行（formula 空）→ 直录卡信号；
//     界面 cement-fineness 单输入列（sieveResidues）→ 直录输入面；
//     判定依据 ∩ 参数挂链标准集 = GB 175-2023；calc 行检测依据 GB/T 8074-2008
//     ∉ 接样单检测依据数组 → 请求体无 testingStandardCode 键
//   - 样品 SAMPLE-FM-0003（保存落库断言锚）
//
// 注意：测试标题不带 M/F/I 字面（fnReporter 正则会误吸作 functional coverage）。
import { afterEach, beforeEach, describe, expect } from "vitest";
import {
  render,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import axios, { getAdapter } from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { fnTest } from "../../fn";
import {
  installRealChain,
  renderedCommissionCodes,
  seedCommissionCodes,
} from "../../helpers/real-chain";
import { AuthProvider, __testSetState, __testReset } from "@/state/auth-context";
import type { AuthState } from "@/api/contracts";
import { DataEntryPage } from "@/features/data-entry/DataEntryPage";

// 整页装配走 FlowStagePage（useAuth 消费方）——Task 3 改形适配：AuthProvider +
// anonymous 直写（dataEntryPage.dom.test.tsx 同款驱动）
const ANON: AuthState = { kind: "anonymous", value: { kind: "anonymous" } };

const originalAdapter = axios.defaults.adapter;
let evaluateCalls: InternalAxiosRequestConfig[] = [];
let saveCalls: InternalAxiosRequestConfig[] = [];

/** axios 适配器响应（data 直出对象——transformResponse 对对象原样透传）。 */
const axResp = (body: unknown): AxiosResponse =>
  ({
    data: body,
    status: 200,
    statusText: "OK",
    headers: {},
    config: {} as InternalAxiosRequestConfig,
  }) as AxiosResponse;

beforeEach(() => {
  cleanup();
  installRealChain();
  __testReset();
  __testSetState(ANON);
  evaluateCalls = [];
  saveCalls = [];
  // axios v1 defaults.adapter 是适配器名数组（["xhr","http","fetch"]）非函数——
  // 委托前先 getAdapter 解析成真适配器函数（Task 7 首跑实锤：裸调用抛
  // "real is not a function"）。
  const real = getAdapter(originalAdapter) as (
    c: InternalAxiosRequestConfig,
  ) => Promise<AxiosResponse>;
  axios.defaults.adapter = ((config: InternalAxiosRequestConfig) => {
    const url = String(config.url ?? "");
    const method = String(config.method ?? "").toLowerCase();
    // 求值请求：拦截 + 记录 + 回确定性响应（合格）
    if (url.includes("/api/calc/evaluate")) {
      evaluateCalls.push(config);
      return Promise.resolve(
        axResp({ strengths: [350], mean: 350, errors: [], verdict: "合格" }),
      );
    }
    // 保存检测记录：拦截 + 记录（零库写——lab_test 种子库不被用例污染）
    if (url.includes("/api/test-records") && method === "post") {
      saveCalls.push(config);
      return Promise.resolve(axResp({ id: "TR-DOM-EVAL-1", verdict: "", ext: {} }));
    }
    return (real as (c: InternalAxiosRequestConfig) => Promise<AxiosResponse>)(config);
  }) as unknown as typeof axios.defaults.adapter;
});

afterEach(() => {
  axios.defaults.adapter = originalAdapter;
  cleanup();
  __testReset();
});

describe("数据录入页服务端求值链", () => {
  fnTest(
    ["M06.F10.I01"],
    "录入细度实测值 → 弹窗发计算求值请求且评定位回显判定、保存携带判定（真种子参数穿透）",
    { timeout: 90_000 },
    async () => {
      render(
        <AuthProvider>
          <MemoryRouter>
            <DataEntryPage />
          </MemoryRouter>
        </AuthProvider>,
      );
      // 行锚用「已渲染委托书编号」非行计数——表头 + 空态行也满足 >1（首跑实锤假锚）
      await waitFor(() => {
        expect(renderedCommissionCodes().length).toBeGreaterThan(0);
      });
      // 种子锚自检：锚行必须真在 data_entry 种子集里（防种子漂移假锚）
      expect(seedCommissionCodes("data_entry").has("WS-2026-F0003")).toBe(true);

      // Task 3 改形：列表切 FlowStagePage（PAGE_SIZE=10 分页，33 条 data_entry 种子
      // 锚行未必在首页）——用页面自带关键字搜索把锚行收敛到首页再点行内按钮
      fireEvent.change(screen.getByPlaceholderText("搜索委托书编号/报告编号/接样人"), {
        target: { value: "WS-2026-F0003" },
      });
      fireEvent.click(screen.getByRole("button", { name: "搜索" }));
      await waitFor(() => {
        const codes = renderedCommissionCodes();
        expect(codes.length).toBeGreaterThan(0);
        for (const code of codes) expect(code).toBe("WS-2026-F0003");
      });

      // 打开锚行工作台
      const targetRow = screen
        .getAllByRole("row")
        .find((r) => r.textContent?.includes("WS-2026-F0003"));
      expect(targetRow, "种子锚行 WS-2026-F0003 必须渲染在待录入列表").toBeDefined();
      fireEvent.click(within(targetRow!).getByRole("button", { name: "录入结果" }));

      // Task 3 改形：参数下拉退役 → 右栏参数平铺，细度（比表面积）卡直出
      //（manual 计算方法行 + 单输入列界面；接样单 testParameters 收窄 + load()
      // pageSize=1000 全量拉齐保高位编码参数不截断）。平铺后水泥两口径细度卡
      // 同带「筛余」输入列——锚输入面收窄到「细度（比表面积）」卡内（断言语义
      // 不变：仍是该卡的直录输入面）。
      const finenessCard = await waitFor(() => {
        const card = screen
          .getAllByText(/细度（比表面积）/)
          .map((el) => el.closest("div.border") as HTMLElement | null)
          .find((el) => el?.querySelector('input[aria-label="第 1 行 筛余 (%)"]'));
        expect(card, "细度（比表面积）卡必须平铺渲染出筛余输入面").toBeDefined();
        return card!;
      });

      // 未录入不发求值请求（不空烧 POST）——按参数收窄到细度卡（Task 3 改形：
      // 参数平铺后其他服务端求值卡会在装载时带上下文自动发 evaluate，页级清零
      // 不再成立；本断言语义=细度直录卡自身不空烧，按 parameterCode 过滤）
      const evaluateCallsFor = (code: string) =>
        evaluateCalls.filter((c) => {
          try {
            return (
              (JSON.parse(String(c.data)) as { parameterCode?: string }).parameterCode ===
              code
            );
          } catch {
            return false;
          }
        });
      await new Promise((r) => setTimeout(r, 700));
      expect(evaluateCallsFor("IP-0548").length, "未录入不得发求值请求").toBe(0);

      // 录入第 1 行筛余 → 直录卡发求值请求
      fireEvent.change(within(finenessCard).getByLabelText("第 1 行 筛余 (%)"), {
        target: { value: "350" },
      });
      const cfg = await waitFor(
        () => {
          const calls = evaluateCallsFor("IP-0548");
          expect(calls.length).toBeGreaterThan(0);
          return calls[0]!;
        },
        { timeout: 5000 },
      );
      expect(String(cfg.url)).toContain("/api/calc/evaluate");
      expect(String(cfg.method).toLowerCase()).toBe("post");
      const body = JSON.parse(String(cfg.data)) as Record<string, unknown>;
      expect(body.parameterCode).toBe("IP-0548");
      // 判定依据 = 接样单判定依据 ∩ 参数挂链标准集（种子双锚 GB 175-2023）
      expect(body.judgmentStandardCode).toBe("GB 175-2023");
      // 直录单值约定 contexts=[{value}]
      expect(body.contexts).toEqual([{ value: 350 }]);
      // 检测依据缺省键省略（calc 行 GB/T 8074-2008 ∉ 检测依据数组——服务端按参数兜底）
      expect("testingStandardCode" in body, "检测依据缺省键省略").toBe(false);

      // 响应判定回显评定位（直录卡徽章映射响应 verdict）。断言面用 document.body：
      // 工作台覆盖整页（Task 3 改形后为手写 overlay div 非 portal，但弹窗内
      // 多卡并存，body 断言面最稳）
      await waitFor(
        () => {
          expect(document.body.textContent).toContain("合格");
        },
        { timeout: 5000 },
      );

      // 自动发射：判定落 dirty → 保存请求携带 verdict（保存被桩拦截，零库写）。
      // saveAll 按 parameters 序落当前样品全部 dirty 卡（Task 3 统一保存语义）
      // ——按 parameterCode 过滤出细度卡那条保存载荷断言（语义同旧断言）
      fireEvent.click(screen.getByRole("button", { name: "保存" }));
      const saveBody = await waitFor(
        () => {
          const hit = saveCalls
            .map((c) => JSON.parse(String(c.data)) as Record<string, unknown>)
            .find((b) => b.parameterCode === "IP-0548") as
            | {
                sampleId?: string;
                parameterCode?: string;
                verdict?: string;
                result?: string;
                ext?: Record<string, unknown>;
              }
            | undefined;
          expect(hit, "细度卡保存载荷必须发出").toBeDefined();
          return hit!;
        },
        { timeout: 5000 },
      );
      expect(saveBody.sampleId).toBe("SAMPLE-FM-0003");
      expect(saveBody.verdict, "自动发射的判定必须随保存落库").toBe("合格");
      // 采集原值随 result/ext 落库（渲染器 emit 形状：字段袋 + 算法产物平铺）
      const resultBag = JSON.parse(String(saveBody.result)) as {
        finenessTable?: { sieveResidues?: number[] };
      };
      expect(resultBag.finenessTable?.sieveResidues).toEqual([350, 0]);
      const extBag = (saveBody.ext ?? {}) as {
        finenessTable?: { sieveResidues?: number[] };
      };
      expect(extBag.finenessTable?.sieveResidues).toEqual([350, 0]);
    },
  );
});
