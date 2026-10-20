import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { pageCount, PAGE_SIZE } from "@/lib/pagination";
import { cn } from "@/lib/utils";

type PaginationProps = {
  pathname: "/customers" | "/vehicles" | "/jobs" | "/invoices";
  page: number;
  total: number;
  q?: string;
  /** Other params to keep (e.g. the jobs status filter). */
  extraQuery?: Record<string, string>;
};

/** "1–25 of 312" plus previous / next links that keep the search. */
export function Pagination({ pathname, page, total, q, extraQuery }: PaginationProps) {
  const t = useTranslations("pagination");
  const pages = pageCount(total);
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  const href = (target: number) => ({
    pathname,
    query: { ...extraQuery, ...(q ? { q } : {}), ...(target > 1 ? { page: String(target) } : {}) },
  });

  return (
    <nav
      aria-label={t("label")}
      className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3"
    >
      <p className="text-muted-foreground">{t("summary", { from, to, total })}</p>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">{t("page", { page, pages })}</span>
          {page > 1 ? (
            <Link
              href={href(page - 1)}
              className={buttonVariants({ variant: "outline" })}
              rel="prev"
            >
              <ChevronLeftIcon aria-hidden />
              {t("previous")}
            </Link>
          ) : (
            <span
              className={cn(
                buttonVariants({ variant: "outline" }),
                "pointer-events-none opacity-50",
              )}
              aria-disabled
            >
              <ChevronLeftIcon aria-hidden />
              {t("previous")}
            </span>
          )}
          {page < pages ? (
            <Link
              href={href(page + 1)}
              className={buttonVariants({ variant: "outline" })}
              rel="next"
            >
              {t("next")}
              <ChevronRightIcon aria-hidden />
            </Link>
          ) : (
            <span
              className={cn(
                buttonVariants({ variant: "outline" }),
                "pointer-events-none opacity-50",
              )}
              aria-disabled
            >
              {t("next")}
              <ChevronRightIcon aria-hidden />
            </span>
          )}
        </div>
      )}
    </nav>
  );
}
