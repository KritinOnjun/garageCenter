import { CarFrontIcon, ReceiptTextIcon, UserIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { CardSection } from "@/components/display/card-section";
import { Plate } from "@/components/display/plate";
import { JobStatusBadge, PaymentBadge } from "@/components/display/status-badges";
import { PageHeader } from "@/components/layout/page-header";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatInteger } from "@/lib/format/number";
import type { JobDetail } from "../queries";
import { JobDetailsForm } from "./job-details-form";
import { JobDocuments } from "./job-documents";
import { JobItemsEditor } from "./job-items-editor";
import { JobStatusStepper } from "./job-status-stepper";

export async function JobDetailView({ detail }: { detail: JobDetail }) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale() as Promise<AppLocale>]);
  const { job, vehicle, customer, items, documents, history, invoices, previousMileage } = detail;
  const liveInvoice = invoices.find((invoice) => invoice.status === "issued");
  const itemRows = items.map((item) => ({
    id: item.id,
    type: item.type,
    description: item.description,
    quantity: String(item.quantity),
    unit_price: item.unit_price.toFixed(2),
  }));
  // Remount the editor whenever the saved list changes (new rows get their ids from the server).
  const itemsKey = items
    .map((item) => `${item.id}:${item.quantity}:${item.unit_price}:${item.sort_order}`)
    .join("|");

  return (
    <>
      <PageHeader
        back={{ href: "/jobs", label: t("jobs.title") }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{job.job_number}</span>
            <JobStatusBadge status={job.status} className="text-base" />
          </span>
        }
        description={`${t("jobs.detail.received", { date: formatDate(job.received_at, locale, "dateTime") })} · ${t(
          "jobs.detail.mileage",
        )} ${formatInteger(job.mileage_in, locale)}`}
      />

      <div className="grid gap-6">
        <CardSection title={t("jobs.detail.status")}>
          <JobStatusStepper key={job.status} jobId={job.id} status={job.status} />
        </CardSection>

        <div className="grid gap-6 lg:grid-cols-2">
          <CardSection title={t("jobs.detail.vehicle")}>
            <Link
              href={`/vehicles/${vehicle.id}`}
              className="flex flex-wrap items-center gap-4 rounded-lg p-2 outline-none hover:bg-brand-50 focus-visible:ring-3 focus-visible:ring-ring"
            >
              <Plate
                plateType={vehicle.plate_type}
                plateNumber={vehicle.plate_number}
                province={vehicle.plate_province}
                size="lg"
              />
              <span className="grid">
                <span className="flex items-center gap-2 text-lg font-semibold">
                  <CarFrontIcon className="size-5 text-slate-500" aria-hidden />
                  {[vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(" ")}
                </span>
                <span className="text-muted-foreground">
                  {[vehicle.color, vehicle.vin].filter(Boolean).join(" · ")}
                </span>
              </span>
            </Link>
          </CardSection>
          <CardSection title={t("jobs.detail.customer")}>
            {customer ? (
              <div className="grid gap-1 p-2">
                <Link
                  href={`/customers/${customer.id}`}
                  className="flex items-center gap-2 text-lg font-semibold text-link underline-offset-4 hover:underline"
                >
                  <UserIcon className="size-5 text-slate-500" aria-hidden />
                  {customer.full_name}
                </Link>
                {[customer.phone_1, customer.phone_2].filter(Boolean).map((phone) => (
                  <a
                    key={phone}
                    href={`tel:${phone}`}
                    className="w-fit text-link underline-offset-4 hover:underline"
                  >
                    {phone}
                  </a>
                ))}
              </div>
            ) : (
              t("common.notSet")
            )}
          </CardSection>
        </div>

        <CardSection title={t("jobs.detail.info.title")}>
          <JobDetailsForm
            key={`${job.mileage_in}|${job.next_service_date}|${job.next_service_mileage}`}
            jobId={job.id}
            previousMileage={previousMileage}
            defaultValues={{
              mileage_in: String(job.mileage_in),
              customer_complaint: job.customer_complaint ?? "",
              inspection_report: job.inspection_report ?? "",
              next_service_date: job.next_service_date ?? "",
              next_service_mileage:
                job.next_service_mileage != null ? String(job.next_service_mileage) : "",
            }}
          />
        </CardSection>

        <CardSection title={t("jobs.items.title")}>
          <JobItemsEditor
            key={itemsKey}
            jobId={job.id}
            items={itemRows}
            locked={Boolean(liveInvoice)}
          />
        </CardSection>

        <CardSection title={t("jobs.documents.title")}>
          <JobDocuments jobId={job.id} vehicleId={vehicle.id} documents={documents} />
        </CardSection>

        <div className="grid gap-6 lg:grid-cols-2">
          {invoices.length > 0 && (
            <CardSection title={t("jobs.detail.invoice.title")}>
              <ul className="grid gap-2">
                {invoices.map((invoice) => (
                  <li key={invoice.id} className="flex flex-wrap items-center gap-3">
                    <ReceiptTextIcon className="size-5 text-slate-500" aria-hidden />
                    <span className="font-mono">{invoice.invoice_number}</span>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(invoice.total, locale)}
                    </span>
                    <PaymentBadge
                      status={invoice.status === "void" ? "void" : invoice.payment_status}
                    />
                  </li>
                ))}
              </ul>
            </CardSection>
          )}
          <CardSection title={t("jobs.detail.history.title")}>
            <ol className="grid gap-2">
              {history.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <JobStatusBadge status={entry.to_status} />
                  <time dateTime={entry.changed_at} className="text-muted-foreground">
                    {formatDate(entry.changed_at, locale, "dateTime")}
                  </time>
                  {entry.changer?.display_name && (
                    <span className="text-muted-foreground">
                      {t("jobs.detail.history.by", { name: entry.changer.display_name })}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </CardSection>
        </div>
      </div>
    </>
  );
}
