// useCalcEvaluate 行为三面（防抖 / 请求组装与同键去重 / seq 乱序守卫 / 错误面）。
//
// 行为契约与 nextjs formulaCardServerEval.dom.test 同构（服务端求值 hook），
// 但 react 传输层是 axios 生成 SDK（calcEvaluateCalc）——stub 形状用 **axios
// adapter 替换**（axios.defaults.adapter = mock；vi.stubGlobal("fetch") 管不到
// axios 请求通道）。adapter 收到的是 transformRequest 序列化后的
// InternalAxiosRequestConfig：url/method/data（JSON 字符串）逐项断言。
//
// 工程设施测试：不挂 fn ID（fn.ts 纪律）；标题不带 M/F/I 字面（fnReporter 误吸）。
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import axios, { AxiosError } from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import {
  useCalcEvaluate,
  type CalcEvaluateInput,
} from "@/features/data-entry/useCalcEvaluate";

/** renderHook 显式 Props（input 可 undefined——rerender 清态面）。 */
type HookProps = { input: CalcEvaluateInput | undefined };

const adapter = vi.fn();

beforeEach(() => {
  adapter.mockReset();
  axios.defaults.adapter = adapter as unknown as typeof axios.defaults.adapter;
});

const baseInput = (over: Partial<CalcEvaluateInput> = {}): CalcEvaluateInput => ({
  parameterCode: "IP-0568",
  judgmentStandardCode: "GB 175-2023",
  testingStandardCode: "GB/T 176-2025",
  formula: "V44 - V43 + m50",
  crossValues: { V44: 11, V43: 10, m50: 0.5 },
  ...over,
});

/** axios 成功响应（求值 OK 面：mean=入参，verdict 合格）。 */
const okResp = (mean: number): AxiosResponse =>
  ({
    data: { strengths: [mean], mean, errors: [], verdict: "合格" },
    status: 200,
    statusText: "OK",
    headers: {},
    config: {} as InternalAxiosRequestConfig,
  }) as AxiosResponse;

/** 400 + body.code 的 AxiosError（rules 求值失败形状：错误判定文案钉死）。 */
const badRequestWithCode = (code: string): AxiosError => {
  const cfg = {} as InternalAxiosRequestConfig;
  return new AxiosError(
    "Request failed with status code 400",
    AxiosError.ERR_BAD_REQUEST,
    cfg,
    {},
    {
      data: { code },
      status: 400,
      statusText: "Bad Request",
      headers: {},
      config: cfg,
    } as AxiosResponse,
  );
};

describe("服务端求值 hook（axios 传输）", () => {
  it(
    "300ms 防抖：窗口内击键只发末次请求，请求体=组装产物（查找式 wire 键面）",
    { timeout: 10_000 },
    async () => {
      adapter.mockResolvedValue(okResp(1.5));
      const { result, rerender } = renderHook<
        ReturnType<typeof useCalcEvaluate>,
        HookProps
      >(({ input }) => useCalcEvaluate(input), {
        initialProps: { input: baseInput() },
      });
      // 防抖窗内改值（新身份对象 = 父组件重渲染形状）
      rerender({ input: baseInput({ crossValues: { V44: 12, V43: 10, m50: 0.5 } }) });
      expect(adapter, "防抖窗内不得提前发出").not.toHaveBeenCalled();
      expect(result.current.pending).toBe(true);
      await waitFor(() => expect(adapter).toHaveBeenCalledTimes(1), {
        timeout: 3000,
      });
      const cfg = adapter.mock.calls[0]![0] as InternalAxiosRequestConfig;
      expect(cfg.method).toBe("post");
      expect(cfg.url).toBe("/api/calc/evaluate");
      const body = JSON.parse(String(cfg.data)) as Record<string, unknown>;
      expect(body.parameterCode).toBe("IP-0568");
      expect(body.judgmentStandardCode).toBe("GB 175-2023");
      expect(body.testingStandardCode).toBe("GB/T 176-2025");
      expect(body.contexts).toEqual([{ V44: 12, V43: 10, m50: 0.5 }]);
      expect("formula" in body, "formula 键退役——服务端按行读").toBe(false);
      await waitFor(() => expect(result.current.data?.mean).toBe(1.5), {
        timeout: 3000,
      });
      expect(result.current.pending).toBe(false);
      expect(result.current.error).toBeNull();
    },
  );

  it(
    "同内容去重：lastKey 烧结后同键重跑（echo 风暴形状）不重发",
    { timeout: 10_000 },
    async () => {
      adapter.mockResolvedValue(okResp(1.5));
      const { rerender } = renderHook<ReturnType<typeof useCalcEvaluate>, HookProps>(
        ({ input }) => useCalcEvaluate(input),
        {
          initialProps: { input: baseInput() },
        },
      );
      await waitFor(() => expect(adapter).toHaveBeenCalledTimes(1), {
        timeout: 3000,
      });
      // 同内容新身份（applyPatch echo）——JSON 去重键必须拦住
      rerender({ input: baseInput() });
      await new Promise((r) => setTimeout(r, 450));
      expect(adapter, "同键请求不得重发（防 ext 回写环）").toHaveBeenCalledTimes(1);
    },
  );

  it(
    "seq 乱序守卫：慢的旧响应后到不得覆盖末次输入的结果",
    { timeout: 10_000 },
    async () => {
      const pending: Array<(v: AxiosResponse) => void> = [];
      adapter.mockImplementation(
        () =>
          new Promise<AxiosResponse>((resolve) => {
            pending.push(resolve);
          }),
      );
      const { result, rerender } = renderHook<
        ReturnType<typeof useCalcEvaluate>,
        HookProps
      >(({ input }) => useCalcEvaluate(input), {
        initialProps: { input: baseInput() },
      });
      await waitFor(() => expect(adapter).toHaveBeenCalledTimes(1), {
        timeout: 3000,
      });
      rerender({ input: baseInput({ crossValues: { V44: 12, V43: 10, m50: 0.5 } }) });
      await waitFor(() => expect(adapter).toHaveBeenCalledTimes(2), {
        timeout: 3000,
      });
      // 末次（第二次）响应先行到达
      await act(async () => {
        pending[1]!(okResp(2.5));
      });
      await waitFor(() => expect(result.current.data?.mean).toBe(2.5), {
        timeout: 3000,
      });
      // 慢的第一次响应（旧输入 1.5）后到 → 不得覆盖
      await act(async () => {
        pending[0]!(okResp(1.5));
      });
      await new Promise((r) => setTimeout(r, 50));
      expect(result.current.data?.mean, "慢响应不得覆盖末次结果").toBe(2.5);
    },
  );

  it(
    "input 变 undefined 即清态：data/error/pending 全复位",
    { timeout: 10_000 },
    async () => {
      adapter.mockResolvedValue(okResp(1.5));
      const { result, rerender } = renderHook<
        ReturnType<typeof useCalcEvaluate>,
        HookProps
      >(({ input }) => useCalcEvaluate(input), {
        initialProps: { input: baseInput() },
      });
      await waitFor(() => expect(result.current.data?.mean).toBe(1.5), {
        timeout: 3000,
      });
      rerender({ input: undefined });
      expect(result.current).toEqual({ data: null, error: null, pending: false });
    },
  );

  it(
    "错误面（rules 400 + body.code）→ error=计算失败（<code>），不滞旧数据",
    { timeout: 10_000 },
    async () => {
      adapter.mockRejectedValueOnce(badRequestWithCode("CALC_LINE_MISSING"));
      adapter.mockResolvedValue(okResp(1.5));
      const { result } = renderHook<ReturnType<typeof useCalcEvaluate>, HookProps>(
        ({ input }) => useCalcEvaluate(input),
        {
          initialProps: { input: baseInput() },
        },
      );
      await waitFor(
        () => expect(result.current.error).toBe("计算失败（CALC_LINE_MISSING）"),
        { timeout: 3000 },
      );
      expect(result.current.data).toBeNull();
      expect(result.current.pending).toBe(false);
    },
  );

  it(
    "错误面（非 AxiosError，服务不可达）→ error=计算服务不可达",
    { timeout: 10_000 },
    async () => {
      adapter.mockRejectedValueOnce(new TypeError("network down"));
      adapter.mockResolvedValue(okResp(1.5));
      const { result } = renderHook<ReturnType<typeof useCalcEvaluate>, HookProps>(
        ({ input }) => useCalcEvaluate(input),
        {
          initialProps: { input: baseInput() },
        },
      );
      await waitFor(() => expect(result.current.error).toBe("计算服务不可达"), {
        timeout: 3000,
      });
      expect(result.current.data).toBeNull();
      expect(result.current.pending).toBe(false);
    },
  );
});
