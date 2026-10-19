import { CarFrontIcon, HistoryIcon, PencilIcon, PlusIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { CardSection, DetailList } from "@/components/display/card-section";
import { Plate } from "@/components/display/plate";
import { JobStatusBadge, PaymentBadge } from "@/components/display/status-badges";
import { ConfirmDeleteButton } from "@/components/form/confirm-delete-button";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/list/empty-state";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { deleteCustomer } from "../actions";
import type { CustomerDetail } from "../queries";

/** The live invoice of a job (a voided one only if nothing replaced it). */
function currentInvoice<T extends { status: string }>(invoices: T[]): T | undefined {
  return invoices.find((invoice) => invoice.status === "issued") ?? invoices[0];
}

export async function CustomerDetailView({ detail }: { detail: CustomerDetail }) {
  const [t, tc, locale] = await Promise.all([
    getTranslations("customers"),
    getTranslations("common"),
    getLocale() as Promise<AppLocale>,
  ]);
  const { customer, vehicles, jobs, jobTotal } = detail;
  const dash = tc("notSet");

  return (
    <>
      <PageHeader
        back={{ href: "/customers", label: t("title") }}
        title={customer.full_name}
        description={t("detail.since", { date: formatDate(customer.created_at, locale) })}
        actions={
          <>
            <Link
              href={`/customers/${customer.id}/edit`}
              className={buttonVariants({ variant: "outline" })}
            >
              <PencilIcon data-icon="inline-start" aria-hidden />
              {tc("edit")}
            </Link>
            <ConfirmDeleteButton
              action={deleteCustomer.bind(null, customer.id)}
              title={t("delete.title", { name: customer.full_name })}
              description={t("delete.description")}
              confirmLabel={t("delete.confirm")}
              successMessage={t("deleted")}
              redirectTo="/customers"
              errorMessages={{ hasVehicles: t("errors.hasVehicles") }}
            />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <CardSection title={t("detail.contact")}>
          <DetailList
            items={[
              {
                label: t("fields.phone1"),
                value: (
                  <a
                    href={`tel:${customer.phone_1}`}
                    className="text-link underline-offset-4 hover:underline"
                  >
                    {customer.phone_1}
                  </a>
                ),
              },
              {
                label: t("fields.phone2"),
                value: customer.phone_2 ? (
                  <a
                    href={`tel:${customer.phone_2}`}
                    className="text-link underline-offset-4 hover:underline"
                  >
                    {customer.phone_2}
                  </a>
                ) : (
                  dash
                ),
              },
              { label: t("fields.address"), value: customer.address ?? dash },
              ...(customer.tax_id
                ? [
                    { label: t("fields.taxId"), value: customer.tax_id },
                    { label: t("fields.taxBranch"), value: customer.tax_branch ?? dash },
                  ]
                : []),
              { label: t("fields.note"), value: customer.note ?? dash },
            ]}
          />
        </CardSection>

        <CardSection
          title={t("detail.vehicles")}
          actions={
            <Link
              href={{ pathname: "/vehicles/new", query: { customer: customer.id } }}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <PlusIcon data-icon="inline-start" aria-hidden />
              {t("detail.addVehicle")}
            </Link>
          }
        >
          {vehicles.length === 0 ? (
            <p className="text-muted-foreground">{t("detail.noVehicles")}</p>
          ) : (
            <ul className="grid gap-3">
              {vehicles.map((vehicle) => (
                <li key={vehicle.id}>
                  <Link
                    href={`/vehicles/${vehicle.id}`}
                    className="flex flex-wrap items-center gap-4 rounded-lg p-3 ring-1 ring-slate-200 outline-none hover:bg-brand-50 focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    <Plate
                      plateType={vehicle.plate_type}
                      plateNumber={vehicle.plate_number}
                      province={vehicle.plate_province}
                    />
                    <span className="grid">
                      <span className="font-medium">
                        {[vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(" ")}
                      </span>
                      <span className="text-muted-foreground">
                        {[
                          vehicle.color,
                          vehicle.vehicle_last_mileage != null
                            ? tc("km", { km: vehicle.vehicle_last_mileage })
                            : null,
                          vehicle.vehicle_last_visit_at
                            ? formatDate(vehicle.vehicle_last_visit_at, locale)
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardSection>
      </div>

      <CardSection
        className="mt-6"
        title={t("detail.jobs")}
        actions={
          jobTotal > jobs.length ? (
            <span className="text-muted-foreground">
              {t("detail.jobsLimited", { shown: jobs.length })}
            </span>
          ) : undefined
        }
      >
        {jobs.length === 0 ? (
          <EmptyState icon={HistoryIcon} title={t("detail.noJobs")} />
        ) : (
          <div className="-m-5">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-5">{t("jobColumns.date")}</TableHead>
                  <TableHead>{t("jobColumns.jobNumber")}</TableHead>
                  <TableHead>{t("jobColumns.vehicle")}</TableHead>
                  <TableHead>{t("jobColumns.complaint")}</TableHead>
                  <TableHead>{t("jobColumns.status")}</TableHead>
                  <TableHead className="px-5 text-right">{t("jobColumns.bill")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => {
                  const invoice = currentInvoice(job.invoices);
                  return (
                    <TableRow key={job.id}>
                      <TableCell className="px-5 whitespace-nowrap">
                        {formatDate(job.received_at, locale)}
                      </TableCell>
                      <TableCell className="font-mono whitespace-nowrap">
                        {job.job_number}
                      </TableCell>
                      <TableCell>
                        {job.vehicles ? (
                          <Link
                            href={`/vehicles/${job.vehicles.id}`}
                            className="inline-flex items-center gap-2 text-link underline-offset-4 hover:underline"
                          >
                            <CarFrontIcon className="size-4" aria-hidden />
                            {job.vehicles.plate_number ??
                              `${job.vehicles.brand} ${job.vehicles.model}`}
                          </Link>
                        ) : (
                          dash
                        )}
                      </TableCell>
                      <TableCell
                        className="max-w-72 truncate"
                        title={job.customer_complaint ?? undefined}
                      >
                        {job.customer_complaint ?? dash}
                      </TableCell>
                      <TableCell>
                        <JobStatusBadge status={job.status} />
                      </TableCell>
                      <TableCell className="px-5 text-right">
                        {invoice ? (
                          <span className="inline-flex flex-col items-end gap-1">
                            <span className="tabular-nums">
                              {formatMoney(invoice.total, locale)}
                            </span>
                            <PaymentBadge
                              status={invoice.status === "void" ? "void" : invoice.payment_status}
                            />
                          </span>
                        ) : (
                          dash
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardSection>
    </>
  );
}
