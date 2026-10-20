import { ReceiptTextIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PaymentBadge } from "@/components/display/status-badges";
import { EmptyState } from "@/components/list/empty-state";
import { Pagination } from "@/components/list/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link, redirect } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format/date";
import { formatMoney, formatSatang } from "@/lib/format/money";
import { pageCount } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { BILL_FILTERS, getOutstanding, listBills, type BillFilter } from "../queries";

export async function BillFilterTabs({ filter, q }: { filter: BillFilter; q: string }) {
  const t = await getTranslations("bills.filters");
  return (
    <nav aria-label={t("label")} className="flex flex-wrap gap-2">
      {BILL_FILTERS.map((option) => (
        <Link
          key={option}
          href={{
            pathname: "/invoices",
            query: { ...(q ? { q } : {}), ...(option !== "unpaid" ? { status: option } : {}) },
          }}
          aria-current={option === filter ? "page" : undefined}
          className={cn(
            "inline-flex min-h-10 items-center rounded-lg px-4 ring-1 outline-none focus-visible:ring-3 focus-visible:ring-ring",
            option === filter
              ? "bg-brand-500 font-semibold text-slate-900 ring-brand-600"
              : "bg-white ring-slate-200 hover:bg-brand-50",
          )}
        >
          {t(option)}
        </Link>
      ))}
    </nav>
  );
}

/** "Total outstanding ฿12,345.00 · 4 bills" */
export async function OutstandingSummary() {
  const [{ satang, count }, t, locale] = await Promise.all([
    getOutstanding(),
    getTranslations("bills"),
    getLocale() as Promise<AppLocale>,
  ]);
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 rounded-xl bg-white px-5 py-4 ring-1 ring-slate-200">
      <span className="text-muted-foreground">{t("outstanding")}</span>
      <span className="text-2xl font-semibold tabular-nums">{formatSatang(satang, locale)}</span>
      <span className="text-muted-foreground">{t("outstandingCount", { count })}</span>
    </div>
  );
}

export async function BillsTable({
  q,
  page,
  filter,
}: {
  q: string;
  page: number;
  filter: BillFilter;
}) {
  const [{ rows, total }, t, tc, locale] = await Promise.all([
    listBills(q, page, filter),
    getTranslations("bills"),
    getTranslations("common"),
    getLocale() as Promise<AppLocale>,
  ]);
  const extra = filter !== "unpaid" ? { status: filter } : undefined;

  if (rows.length === 0 && total > 0) {
    redirect({
      href: {
        pathname: "/invoices",
        query: { ...extra, ...(q ? { q } : {}), page: String(pageCount(total)) },
      },
      locale,
    });
  }
  if (rows.length === 0) {
    if (q)
      return (
        <EmptyState
          icon={ReceiptTextIcon}
          title={t("noResults.title")}
          description={t("noResults.description", { q })}
        />
      );
    if (filter !== "all")
      return (
        <EmptyState
          icon={ReceiptTextIcon}
          title={t("emptyFilter.title")}
          description={t("emptyFilter.description")}
        />
      );
    return (
      <EmptyState
        icon={ReceiptTextIcon}
        title={t("empty.title")}
        description={t("empty.description")}
      />
    );
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-4">{t("columns.number")}</TableHead>
            <TableHead className="hidden xl:table-cell">{t("columns.job")}</TableHead>
            <TableHead>{t("columns.customer")}</TableHead>
            <TableHead className="text-right">{t("columns.total")}</TableHead>
            <TableHead className="px-4 text-right">{t("columns.balance")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((bill) => {
            const job = bill.jobs;
            return (
              <TableRow
                key={bill.id}
                className={bill.status === "void" ? "text-muted-foreground" : undefined}
              >
                <TableCell className="px-4 whitespace-nowrap">
                  {job ? (
                    <Link
                      href={`/jobs/${job.id}`}
                      className={cn(
                        "font-mono text-link underline-offset-4 hover:underline",
                        bill.status === "void" && "line-through",
                      )}
                    >
                      {bill.invoice_number}
                    </Link>
                  ) : (
                    <span className="font-mono">{bill.invoice_number}</span>
                  )}
                  <div className="text-muted-foreground">
                    {[
                      formatDate(bill.issued_at, locale),
                      bill.paper_number ? t("paperShort", { number: bill.paper_number }) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </TableCell>
                <TableCell className="hidden whitespace-nowrap xl:table-cell">
                  {job ? (
                    <Link
                      href={`/jobs/${job.id}`}
                      className="font-mono text-link underline-offset-4 hover:underline"
                    >
                      {job.job_number}
                    </Link>
                  ) : (
                    tc("notSet")
                  )}
                </TableCell>
                <TableCell>
                  {job?.customers ? (
                    <Link
                      href={`/customers/${job.customers.id}`}
                      className="text-link underline-offset-4 hover:underline"
                    >
                      {job.customers.full_name}
                    </Link>
                  ) : (
                    tc("notSet")
                  )}
                  {job?.vehicles && (
                    <Link
                      href={`/vehicles/${job.vehicles.id}`}
                      className="block text-muted-foreground underline-offset-4 hover:underline"
                      lang="th"
                    >
                      {[job.vehicles.plate_number, job.vehicles.plate_province]
                        .filter(Boolean)
                        .join(" ") || `${job.vehicles.brand} ${job.vehicles.model}`}
                    </Link>
                  )}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">
                  {formatMoney(bill.total, locale)}
                </TableCell>
                <TableCell className="px-4 text-right whitespace-nowrap">
                  <div className="font-medium tabular-nums">
                    {formatMoney(bill.balance ?? 0, locale)}
                  </div>
                  <PaymentBadge status={bill.status === "void" ? "void" : bill.payment_status} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Pagination pathname="/invoices" page={page} total={total} q={q} extraQuery={extra} />
    </>
  );
}
