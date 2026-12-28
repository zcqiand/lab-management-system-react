// InlineLoading — 行内加载态（照搬 nextjs src/components/app/inline-loading.tsx，
// 2026-12-03 前端功能面对齐批 Task 2：AssociationManager 依赖件随批入库）。
//
// 形态 = PageLoading 同款 Loader2 animate-spin + 「加载中...」文字。文字保留三点
// 形状（PageLoading 是省略号「…」）——既有加载门控测试按「加载中...」断言。
// 分工：页级整页占位用 PageLoading，行内/下拉区/弹窗内小块用本组件。
import { Loader2 } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";

export function InlineLoading({
  className = "text-sm text-gray-400",
}: {
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} role="status">
      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
      <span>{t("common.loadingDots")}</span>
    </span>
  );
}
