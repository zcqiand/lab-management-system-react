// R3（spec 2026-11-23 G3）：记录复现卡——GET /api/calc/records/{recordId}
// （rules :5214 直连，rules-dispatch 分流），检测数据记录行「公式复现」展开动作消费。
// 只读四段展示（逐组值/均值/错误/判定），不落库；404 CALC_METHOD_NOT_FOUND →
// 「该记录无适用计算方法」，502/网络错 → 「计算服务不可达」（禁兜本地旧值）。
// react 适配（2026-12-03 前端功能面对齐批 Task 6）：nextjs 用 apiRequest(fetch)+
// getToken——本仓换 calcGetCalcRecord（axios 生成物）取 .data；404 判定走
// http-client toApiError（axios 错误统一包成 ApiError 带 status）。
import { useState } from "react";

import { calcGetCalcRecord } from "@/api/endpoints/calc/calc";
import type { CalcEvaluationResult } from "@/api/endpoints/model";
import { toApiError } from "@/api/http-client";
import { dictVerdict } from "@/i18n/dict-verdict";
import { useI18n } from "@/i18n/use-i18n";

const NOT_FOUND_MSG = "该记录无适用计算方法";
const UNREACHABLE = "计算服务不可达";

export function CalcReproductionCard({ recordId }: { recordId: string }) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<CalcEvaluationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    setPending(true);
    setError(null);
    setData(null);
    calcGetCalcRecord(recordId)
      .then((res) => {
        setData(res.data);
        setPending(false);
      })
      .catch((e: unknown) => {
        setError(toApiError(e).status === 404 ? NOT_FOUND_MSG : UNREACHABLE);
        setPending(false);
      });
  };

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={toggle}
        className="text-xs text-blue-600 hover:underline"
        aria-expanded={open}
        data-fn="M06.F10.I02"
      >
        {open ? "收起公式复现" : "公式复现"}
      </button>
      {open && (
        <div className="mt-1 text-xs text-gray-600 bg-gray-50 rounded p-2 space-y-1">
          {pending && <div>复现中…</div>}
          {error && <div className="text-red-500">{error}</div>}
          {data && (
            <>
              <div>
                逐组值：
                <span className="font-medium text-gray-900">
                  {data.strengths.map((v) => (v === null ? "—" : String(v))).join("、") ||
                    "—"}
                </span>
              </div>
              <div>
                均值：
                <span className="font-medium text-gray-900">
                  {data.mean === null ? "—" : String(data.mean)}
                </span>
              </div>
              <div>
                错误：
                {data.errors.length > 0 ? (
                  <span className="text-red-500">
                    {data.errors.map((e) => e.message).join("；")}
                  </span>
                ) : (
                  "无"
                )}
              </div>
              <div>
                判定：
                <span className="font-medium text-gray-900">
                  {dictVerdict(data.verdict ?? "", locale) || "—"}
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
