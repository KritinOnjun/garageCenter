import {
  CarFrontIcon,
  ClipboardCheckIcon,
  ClipboardPlusIcon,
  PhoneIcon,
  ReceiptTextIcon,
  TruckIcon,
  type LucideIcon,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { CardSection } from "@/components/display/card-section";
import { Plate } from "@/components/display/plate";
import { JobStatusBadge } from "@/components/display/status-badges";
import { EmptyState } from "@/components/list/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { OPEN_STATUSES } from "@/features/jobs/schema";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatCalendarDate, formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { cn } from "@/lib/utils";
import { getDashboardSummary, getInShopJobs, getServiceDue } from "../queries";
import { ContactedButton } from "./contacted-button";

function Stat({
  icon: Icon,
  label,
  value,
  detail,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail?: string;
  href?: string;
}) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-5" aria-hidden />
        {label}
      </span>
      <span className="text-3xl font-semibold tabular-nums">{value}</span>
      {detail && <span className="text-muted-foreground">{detail}</span>}
    </>
  );
  const className = "grid gap-1 rounded-xl bg-white p-5 ring-1 ring-slate-200";
  return href ? (
    <Link
      href={href}
      className={cn(
        className,
        "outline-none hover:bg-brand-50 focus-visible:ring-3 focus-visible:ring-ring",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

export async function DashboardStats() {
  const [summary, t, locale] = await Promise.all([
    getDashboardSummary(),
    getTranslations("dashboard"),
    getLocale() as Promise<AppLocale>,
  ]);
  const inShop = Object.values(summary.inShop).reduce((sum, n) => sum + n, 0);
  const number = (n: number) =>
    new Intl.NumberFormat(locale === "th" ? "th-TH" : "en-GB").format(n);
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      <Stat
        icon={ClipboardPlusIcon}
        label={t("stats.receivedToday")}
        value={number(summary.receivedToday)}
      />
      <Stat
        icon={ClipboardCheckIcon}
        label={t("stats.completedToday")}
        value={number(summary.completedToday)}
      />
      <Stat
        icon={TruckIcon}
        label={t("stats.deliveredToday")}
        value={number(summary.deliveredToday)}
      />
      <Stat icon={CarFrontIcon} label={t("stats.inShop")} value={number(inShop)} href="/jobs" />
      <Stat
        icon={ReceiptTextIcon}
        label={t("stats.unpaid")}
        value={formatMoney(summary.unpaidTotal, locale)}
        detail={t("stats.unpaidCount", { count: summary.unpaidCount })}
        href="/invoices"
      />
    </div>
  );
}

export async function InShopBoard() {
  const [jobs, t, locale] = await Promise.all([
    getInShopJobs(),
    getTranslations("dashboard.inShop"),
    getLocale() as Promise<AppLocale>,
  ]);
  const groups = OPEN_STATUSES.map((status) => ({
    status,
    jobs: jobs.filter((job) => job.status === status),
  })).filter((group) => group.jobs.length > 0);

  return (
    <CardSection
      title={t("title")}
      actions={
        <Link href="/jobs" className={buttonVariants({ variant: "outline", size: "sm" })}>
          {t("viewAll")}
        </Link>
      }
    >
      {groups.length === 0 ? (
        <EmptyState icon={CarFrontIcon} title={t("empty")} />
      ) : (
        <div className="grid gap-5">
          {groups.map((group) => (
            <section key={group.status} className="grid gap-2">
              <h3 className="flex items-center gap-2">
                <JobStatusBadge status={group.status} />
                <span className="text-muted-foreground tabular-nums">{group.jobs.length}</span>
              </h3>
              {/* One card per row while the board shares the width with the reminders (xl). */}
              <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                {group.jobs.map((job) => {
                  const days = job.days_in_shop;
                  return (
                    <li key={job.id}>
                      <Link
                        href={`/jobs/${job.id}`}
                        className="flex items-center gap-3 rounded-lg p-3 ring-1 ring-slate-200 outline-none hover:bg-brand-50 focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        {job.vehicles && (
                          <Plate
                            plateType={job.vehicles.plate_type}
                            plateNumber={job.vehicles.plate_number}
                            province={job.vehicles.plate_province}
                          />
                        )}
                        <span className="grid min-w-0">
                          <span className="truncate font-medium">
                            {job.vehicles
                              ? `${job.vehicles.brand} ${job.vehicles.model}`
                              : job.job_number}
                          </span>
                          <span className="truncate text-muted-foreground">
                            {job.customers?.full_name}
                          </span>
                          <span
                            className={cn(
                              "text-sm",
                              days >= 7 ? "font-medium text-amber-800" : "text-muted-foreground",
                            )}
                          >
                            {days === 0
                              ? t("today")
                              : `${t("days", { days })} · ${formatDate(job.received_at, locale)}`}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </CardSection>
  );
}

export async function ServiceDueList() {
  const [rows, t, locale] = await Promise.all([
    getServiceDue(),
    getTranslations("dashboard.serviceDue"),
    getLocale() as Promise<AppLocale>,
  ]);

  return (
    <CardSection
      title={t("title")}
      actions={<span className="text-sm text-muted-foreground">{t("description")}</span>}
    >
      {rows.length === 0 ? (
        <EmptyState icon={PhoneIcon} title={t("empty")} />
      ) : (
        <ul className="grid gap-3">
          {rows.map((row) => {
            const contacted = row.reminder_status === "notified";
            const due =
              row.days_until < 0
                ? t("overdue", { days: -row.days_until })
                : row.days_until === 0
                  ? t("dueToday")
                  : t("dueIn", { days: row.days_until });
            return (
              <li
                key={row.job_id}
                className={cn(
                  "grid gap-2 rounded-lg p-3 ring-1",
                  contacted
                    ? "bg-slate-50 ring-slate-200"
                    : row.days_until < 0
                      ? "ring-amber-300"
                      : "ring-slate-200",
                )}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`/vehicles/${row.vehicle_id}`}
                    className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    <Plate
                      plateType={row.plate_type}
                      plateNumber={row.plate_number}
                      province={row.plate_province}
                    />
                  </Link>
                  <span className="grid min-w-0 flex-1">
                    <span className="font-medium">{`${row.brand} ${row.model}`}</span>
                    <Link
                      href={`/customers/${row.customer_id}`}
                      className="w-fit text-link underline-offset-4 hover:underline"
                    >
                      {row.customer_name}
                    </Link>
                  </span>
                  <span className="grid text-right">
                    <span
                      className={cn(
                        "font-semibold",
                        row.days_until < 0 && !contacted && "text-amber-800",
                      )}
                    >
                      {due}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {formatCalendarDate(row.next_service_date, locale)}
                    </span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <a
                    href={`tel:${row.phone_1}`}
                    className="inline-flex items-center gap-1.5 text-link underline-offset-4 hover:underline"
                  >
                    <PhoneIcon className="size-4" aria-hidden />
                    {row.phone_1}
                  </a>
                  {row.next_service_mileage != null && (
                    <span className="text-muted-foreground">
                      {t("atMileage", { km: row.next_service_mileage })}
                    </span>
                  )}
                  {row.last_mileage != null && (
                    <span className="text-muted-foreground">
                      {t("lastMileage", { km: row.last_mileage })}
                    </span>
                  )}
                  <span className="ml-auto flex flex-wrap items-center gap-2">
                    {contacted && row.reminder_notified_at && (
                      <span className="text-sm text-muted-foreground">
                        {t("contacted", {
                          date: formatDate(row.reminder_notified_at, locale, "dateTime"),
                        })}
                      </span>
                    )}
                    <ContactedButton jobId={row.job_id} contacted={contacted} />
                    <Link
                      href={{ pathname: "/jobs/new", query: { vehicle: row.vehicle_id } }}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      {t("checkIn")}
                    </Link>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </CardSection>
  );
}
