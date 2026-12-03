// REQ-2026-040 T5 reportNameInterface hook loading 透出——行为标准见
// output/lab-management-system-shared/docs/requirements/REQ-2026-040-loading-state.md §3：
// hook 透出 loading 字段（T6 消费），消费方据以门控、禁静默空渲染。
// 工程设施测试：不挂 fn ID（fn.ts 纪律）。
// 照搬 nextjs 同名测试（2026-12-03 前端功能面对齐批）；react 侧走 installRealChain
// 真链路（源落定 = 真 rules :5214 report-name-interfaces 两 GET）。
import { beforeEach, describe, expect, it } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { installRealChain } from "../../helpers/real-chain";
import { useReportNameInterfaces } from "@/features/data-entry/models/reportNameInterface";

beforeEach(() => {
  installRealChain();
});

describe("useReportNameInterfaces loading 透出（REQ-2026-040 T5）", () => {
  it("初始 loading=true，源落定后 loading=false", { timeout: 45_000 }, async () => {
    const { result } = renderHook(() => useReportNameInterfaces());
    expect(result.current.loading).toBe(true);
    await waitFor(
      () => {
        expect(result.current.loading).toBe(false);
      },
      { timeout: 45_000 },
    );
  });
});
