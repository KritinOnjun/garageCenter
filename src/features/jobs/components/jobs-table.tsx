import { WrenchIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Plate } from "@/components/display/plate";
import { JobStatusBadge } from "@/components/display/status-badges";
import { EmptyState } from "@/components/list/empty-state";
import { Pagination } from "@/components/list/pagination";
import { buttonVariants } from "@/components/ui/button";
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
import { formatMoney } from "@/lib/format/money";
import { pageCount } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { JOB_FILTERS, listJobs, type JobFilter } from "../queries";

/** Status tabs above the jobs list (links: they keep the search, reset the page). */
export async function JobFilterTabs({ filter, q }: { filter: JobFilter; q: string }) {
  const t = await getTranslations("jobs.filters");
  return (
    <nav aria-label={t("label")} className="flex flex-wrap gap-2">
      {JOB_FILTERS.map((option) => (
        <Link
          key={option}
          href={{
            pathname: "/jobs",
            query: { ...(q ? { q } : {}), ...(option !== "open" ? { status: option } : {}) },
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

export async function JobsTable({
  q,
  page,
  filter,
}: {
  q: string;
  page: number;
  filter: JobFilter;
}) {
  const [{ rows, total }, t, tc, locale] = await Promise.all([
    listJobs(q, page, filter),
    getTranslations("jobs"),
    getTranslations("common"),
    getLocale() as Promise<AppLocale>,
  ]);
  const query = { ...(q ? { q } : {}), ...(filter !== "open" ? { status: filter } : {}) };

  if (rows.length === 0 && total > 0) {
    redirect({
      href: { pathname: "/jobs", query: { ...query, page: String(pageCount(total)) } },
      locale,
    });
  }
  if (rows.length === 0) {
    if (q)
      return (
        <EmptyState
          icon={WrenchIcon}
          title={t("noResults.title")}
          description={t("noResults.description", { q })}
        />
      );
    if (filter !== "all")
      return (
        <EmptyState
          icon={WrenchIcon}
          title={t("emptyFilter.title")}
          description={t("emptyFilter.description")}
        />
      );
    return (
      <EmptyState
        icon={WrenchIcon}
        title={t("empty.title")}
        description={t("empty.description")}
        action={
          <Link href="/jobs/new" className={buttonVariants()}>
            {t("new")}
          </Link>
        }
      />
    );
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-4">{t("columns.number")}</TableHead>
            <TableHead>{t("columns.vehicle")}</TableHead>
            <TableHead>{t("columns.customer")}</TableHead>
            <TableHead className="hidden xl:table-cell">{t("columns.complaint")}</TableHead>
            <TableHead>{t("columns.status")}</TableHead>
            <TableHead className="px-4 text-right">{t("columns.total")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((job) => (
            <TableRow key={job.id}>
              <TableCell className="px-4 whitespace-nowrap">
                <Link
                  href={`/jobs/${job.id}`}
                  className="font-mono font-medium text-link underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
                >
                  {job.job_number}
                </Link>
                <div className="text-muted-foreground">
                  {formatDate(job.received_at, locale, "dateTime")}
                </div>
              </TableCell>
              <TableCell>
                {job.vehicles ? (
                  <Link
                    href={`/vehicles/${job.vehicles.id}`}
                    className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    <Plate
                      plateType={job.vehicles.plate_type}
                      plateNumber={job.vehicles.plate_number}
                      province={job.vehicles.plate_province}
                    />
                    <span className="hidden text-muted-foreground 2xl:inline">{`${job.vehicles.brand} ${job.vehicles.model}`}</span>
                  </Link>
                ) : (
                  tc("notSet")
                )}
              </TableCell>
              <TableCell>
                {job.customers ? (
                  <Link
                    href={`/customers/${job.customers.id}`}
                    className="text-link underline-offset-4 hover:underline"
                  >
                    {job.customers.full_name}
                  </Link>
                ) : (
                  tc("notSet")
                )}
              </TableCell>
              <TableCell
                className="hidden max-w-64 truncate xl:table-cell"
                title={job.customer_complaint ?? undefined}
              >
                {job.customer_complaint ?? tc("notSet")}
              </TableCell>
              <TableCell>
                <JobStatusBadge status={job.status} />
              </TableCell>
              <TableCell className="px-4 text-right whitespace-nowrap tabular-nums">
                {formatMoney(job.job_items_total ?? 0, locale)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <JobsPagination page={page} total={total} q={q} filter={filter} />
    </>
  );
}

/** Pagination that also keeps ?status=. */
function JobsPagination({
  page,
  total,
  q,
  filter,
}: {
  page: number;
  total: number;
  q: string;
  filter: JobFilter;
}) {
  return (
    <Pagination
      pathname="/jobs"
      page={page}
      total={total}
      q={q}
      extraQuery={filter !== "open" ? { status: filter } : undefined}
    />
  );
}
