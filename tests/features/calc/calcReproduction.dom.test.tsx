// 记录复现卡（R3 spec 2026-11-23 G3）：记录行「公式复现」展开动作
// → GET /api/calc/records/{recordId}（react 侧 calcGetCalcRecord axios 生成物
// → rules :5214 直连），只读四段展示 strengths/mean/errors/verdict，不落库。
// 404 CALC_METHOD_NOT_FOUND → 「该记录无适用计算方法」；502/网络错 →
// 「计算服务不可达」。用例集照搬 nextjs 同名文件（前端功能面对齐批 Task 6）；
// 唯一适配 = 传输层 stub 形状：nextjs 侧 vi.stubGlobal("fetch") 管不到 react
// 的 axios 通道，改用 axios.defaults.adapter 替换——adapter 收到
// transformRequest 序列化后的 InternalAxiosRequestConfig（url 逐项断言），
// 响应以 AxiosResponse 形状 resolve。本文件自带 adapter 保存/还原
//（afterEach restore——禁在该文件混真链路用例，Task 5 同款纪律）。
//
// 注意：测试标题不带 M/F/I 字面（fnReporter 正则会误吸作 functional coverage）。
import { afterEach, beforeEach, describe, expect, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import axios from "axios";
import { AxiosError } from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { fnTest } from "../../fn";
import { CalcReproductionCard } from "@/features/calc/CalcReproductionCard";

const adapter = vi.fn();
const originalAdapter = axios.defaults.adapter;

const okResp = (payload: unknown): AxiosResponse => ({
  data: payload,
  status: 200,
  statusText: "OK",
  headers: {},
  config: {} as InternalAxiosRequestConfig,
});

/** 非 2xx：adapter 整体替换后 axios settle 不再运行（settle 在默认 adapter 内部），
 * mock 层 resolve 一个 404 AxiosResponse 会直通成功分支污染 data 形状——
 * 必须按 AxiosError 形状 reject（response.status/data 齐备，toApiError 认得）。 */
const err404 = (payload: unknown): Error =>
  new AxiosError(
    "Request failed with status code 404",
    AxiosError.ERR_BAD_REQUEST,
    {} as InternalAxiosRequestConfig,
    null,
    {
      data: payload,
      status: 404,
      statusText: "Not Found",
      headers: {},
      config: {} as InternalAxiosRequestConfig,
    } as AxiosResponse,
  );

beforeEach(() => {
  cleanup();
  adapter.mockReset();
  axios.defaults.adapter = adapter as unknown as typeof axios.defaults.adapter;
});
afterEach(() => {
  axios.defaults.adapter = originalAdapter;
});

describe("记录复现卡", () => {
  fnTest(["M06.F10.I02"], "展开 → 请求记录复现接口并只读展示复算均值与判定", async () => {
    adapter.mockResolvedValue(
      okResp({
        strengths: [1.5],
        mean: 1.5,
        errors: [],
        verdict: "合格",
      }),
    );
    const { container, getByRole } = render(<CalcReproductionCard recordId="r1" />);
    fireEvent.click(getByRole("button", { name: "公式复现" }));
    await waitFor(
      () => {
        expect(adapter).toHaveBeenCalled();
      },
      { timeout: 2000 },
    );
    const cfg = adapter.mock.calls[0]![0] as InternalAxiosRequestConfig;
    expect(String(cfg.url)).toContain("/api/calc/records/r1");
    await waitFor(
      () => {
        expect(container.textContent).toContain("1.5");
        expect(container.textContent).toContain("合格");
      },
      { timeout: 2000 },
    );
  });

  fnTest(
    ["M06.F10.I02"],
    "404 CALC_METHOD_NOT_FOUND → 显该记录无适用计算方法",
    { timeout: 45_000 },
    async () => {
      adapter.mockRejectedValue(
        err404({ code: "CALC_METHOD_NOT_FOUND", message: "no method" }),
      );
      const { container, getByRole } = render(<CalcReproductionCard recordId="r2" />);
      fireEvent.click(getByRole("button", { name: "公式复现" }));
      await waitFor(
        () => {
          expect(container.textContent).toContain("该记录无适用计算方法");
        },
        { timeout: 2000 },
      );
    },
  );

  fnTest(
    ["M06.F10.I02"],
    "502/网络错 → 显计算服务不可达",
    { timeout: 45_000 },
    async () => {
      adapter.mockRejectedValue(new Error("network down"));
      const { container, getByRole } = render(<CalcReproductionCard recordId="r3" />);
      fireEvent.click(getByRole("button", { name: "公式复现" }));
      await waitFor(
        () => {
          expect(container.textContent).toContain("计算服务不可达");
        },
        { timeout: 2000 },
      );
    },
  );
});
