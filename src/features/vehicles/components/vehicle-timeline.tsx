import {
  ArrowRightLeftIcon,
  FileTextIcon,
  ImageIcon,
  ReceiptTextIcon,
  WrenchIcon,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { JobStatusBadge, PaymentBadge } from "@/components/display/status-badges";
import { EmptyState } from "@/components/list/empty-state";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatCalendarDate, formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatInteger } from "@/lib/format/number";
import type { VehicleDetail, VehicleJob } from "../queries";

type TimelineEvent =
  | { kind: "job"; at: string; job: VehicleJob }
  | { kind: "owner"; at: string; change: VehicleDetail["ownerChanges"][number] };

/** Every visit and ownership change of the vehicle, newest first. */
export async function VehicleTimeline({ detail }: { detail: VehicleDetail }) {
  const t = await getTranslations("vehicles");
  const events: TimelineEvent[] = [
    ...detail.jobs.map((job) => ({ kind: "job" as const, at: job.received_at, job })),
    ...detail.ownerChanges.map((change) => ({
      kind: "owner" as const,
      at: change.changed_at,
      change,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  if (events.length === 0) {
    return <EmptyState icon={WrenchIcon} title={t("detail.noHistory")} />;
  }

  return (
    <ol className="relative grid gap-5 border-l-2 border-slate-200 pl-6">
      {events.map((event) =>
        event.kind === "job" ? (
          <JobEntry
            key={`job-${event.job.id}`}
            job={event.job}
            currentOwnerId={detail.vehicle.customers?.id}
          />
        ) : (
          <OwnerChangeEntry key={`owner-${event.change.id}`} change={event.change} />
        ),
      )}
    </ol>
  );
}

function Dot({ className }: { className: string }) {
  return (
    <span
      className={`absolute -left-[33px] mt-1.5 flex size-4 items-center justify-center rounded-full ring-4 ring-slate-50 ${className}`}
      aria-hidden
    />
  );
}

async function OwnerChangeEntry({ change }: { change: VehicleDetail["ownerChanges"][number] }) {
  const [t, locale] = await Promise.all([
    getTranslations("vehicles"),
    getLocale() as Promise<AppLocale>,
  ]);
  return (
    <li className="relative">
      <Dot className="bg-slate-400" />
      <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
        <ArrowRightLeftIcon className="size-4" aria-hidden />
        <time dateTime={change.changed_at}>{formatDate(change.changed_at, locale)}</time>
        <span>
          {t("timeline.ownerChanged", {
            from: change.from_customer?.full_name ?? "—",
            to: change.to_customer?.full_name ?? "—",
          })}
        </span>
      </div>
    </li>
  );
}

async function JobEntry({ job, currentOwnerId }: { job: VehicleJob; currentOwnerId?: string }) {
  const [t, td, ti, locale] = await Promise.all([
    getTranslations("vehicles.timeline"),
    getTranslations("docType"),
    getTranslations("itemType"),
    getLocale() as Promise<AppLocale>,
  ]);
  // Integer satang: no float drift when adding up baht amounts.
  const itemsTotal =
    job.job_items.reduce((sum, item) => sum + Math.round((item.line_total ?? 0) * 100), 0) / 100;
  const invoice = job.invoices.find((i) => i.status === "issued") ?? job.invoices[0];
  // Shown only when someone other than the current owner brought the car in.
  const broughtBy = job.customers && job.customers.id !== currentOwnerId ? job.customers : null;

  return (
    <li className="relative">
      <Dot className={job.status === "cancelled" ? "bg-slate-300" : "bg-brand-600"} />
      <article className="grid gap-4 rounded-xl bg-white p-5 ring-1 ring-slate-200">
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <time dateTime={job.received_at} className="text-lg font-semibold">
            {formatDate(job.received_at, locale)}
          </time>
          <Link
            href={`/jobs/${job.id}`}
            className="font-mono text-link underline-offset-4 hover:underline"
          >
            {job.job_number}
          </Link>
          <JobStatusBadge status={job.status} />
          <span className="ml-auto tabular-nums">
            {t("mileage")} <strong>{formatInteger(job.mileage_in, locale)}</strong>
          </span>
        </header>

        {broughtBy && (
          <p className="text-muted-foreground">
            {t.rich("broughtBy", {
              name: broughtBy.full_name,
              link: (chunks) => (
                <Link
                  href={`/customers/${broughtBy.id}`}
                  className="text-link underline-offset-4 hover:underline"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        )}

        {(job.customer_complaint || job.inspection_report) && (
          <div className="grid gap-3 md:grid-cols-2">
            {job.customer_complaint && (
              <div>
                <h4 className="font-medium">{t("complaint")}</h4>
                <p className="whitespace-pre-line">{job.customer_complaint}</p>
              </div>
            )}
            {job.inspection_report && (
              <div>
                <h4 className="font-medium">{t("inspection")}</h4>
                <p className="whitespace-pre-line">{job.inspection_report}</p>
              </div>
            )}
          </div>
        )}

        <div>
          <h4 className="mb-2 font-medium">{t("items")}</h4>
          {job.job_items.length === 0 ? (
            <p className="text-muted-foreground">{t("noItems")}</p>
          ) : (
            <table className="w-full">
              <thead className="sr-only">
                <tr>
                  <th>{t("items")}</th>
                  <th>{t("quantity")}</th>
                  <th>{t("amount")}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {job.job_items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-1.5 pr-3">
                      <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-sm text-slate-700">
                        {ti(item.type)}
                      </span>
                      {item.description}
                    </td>
                    <td className="py-1.5 pr-3 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                      {t("qtyPrice", {
                        qty: item.quantity,
                        price: formatMoney(item.unit_price, locale),
                      })}
                    </td>
                    <td className="py-1.5 text-right whitespace-nowrap tabular-nums">
                      {formatMoney(item.line_total ?? 0, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2">
                  <td className="pt-2 font-medium" colSpan={2}>
                    {t("itemsTotal")}
                  </td>
                  <td className="pt-2 text-right font-semibold whitespace-nowrap tabular-nums">
                    {formatMoney(itemsTotal, locale)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        {(invoice || job.documents.length > 0 || job.next_service_date) && (
          <footer className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-4">
            {invoice && (
              <span className="inline-flex flex-wrap items-center gap-2">
                <ReceiptTextIcon className="size-5 text-slate-500" aria-hidden />
                <span>
                  {t.rich("invoice", {
                    number: invoice.invoice_number,
                    num: (chunks) => <span className="font-mono">{chunks}</span>,
                  })}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(invoice.total, locale)}
                </span>
                <PaymentBadge
                  status={invoice.status === "void" ? "void" : invoice.payment_status}
                />
              </span>
            )}
            {job.next_service_date && (
              <span className="text-muted-foreground">
                {t("nextService", { date: formatCalendarDate(job.next_service_date, locale) })}
                {job.next_service_mileage != null &&
                  ` ${t("nextServiceKm", { km: job.next_service_mileage })}`}
              </span>
            )}
            {job.documents.length > 0 && (
              <ul className="flex w-full flex-wrap gap-2" aria-label={t("documents")}>
                {job.documents.map((document) => {
                  const Icon = document.mime_type.startsWith("image/") ? ImageIcon : FileTextIcon;
                  return (
                    <li key={document.id}>
                      <a
                        href={`/api/documents/${document.id}`}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex max-w-72 items-center gap-2 rounded-lg px-3 py-1.5 ring-1 ring-slate-200 outline-none hover:bg-brand-50 focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        <Icon className="size-4 shrink-0 text-slate-500" aria-hidden />
                        <span className="shrink-0 font-medium">{td(document.doc_type)}</span>
                        <span className="truncate text-muted-foreground">{document.file_name}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </footer>
        )}
      </article>
    </li>
  );
}
