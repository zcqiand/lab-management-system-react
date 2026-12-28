import { Button } from "@/components/ui/button";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useI18n } from "@/i18n/use-i18n";

/**
 * 分页条。列表页底部统一走这里。受控：page 由调用方持有。
 */
function PaginationBar({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total?: number;
  onPageChange: (page: number) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-between">
      <p className="text-muted-foreground text-sm">
        {total != null ? t("common.totalCountSep", { total }) : ""}
        {t("common.pageOf", { page, totalPages })}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeftIcon />
          {t("common.previousPage")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          {t("common.nextPage")}
          <ChevronRightIcon />
        </Button>
      </div>
    </div>
  );
}

export { PaginationBar };
