import { CarFrontIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Plate } from "@/components/display/plate";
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
import { pageCount } from "@/lib/pagination";
import { listVehicles } from "../queries";

export async function VehiclesTable({ q, page }: { q: string; page: number }) {
  const [{ rows, total }, t, tc, locale] = await Promise.all([
    listVehicles(q, page),
    getTranslations("vehicles"),
    getTranslations("common"),
    getLocale() as Promise<AppLocale>,
  ]);

  if (rows.length === 0 && total > 0) {
    redirect({
      href: {
        pathname: "/vehicles",
        query: { ...(q ? { q } : {}), page: String(pageCount(total)) },
      },
      locale,
    });
  }
  if (rows.length === 0) {
    return q ? (
      <EmptyState
        icon={CarFrontIcon}
        title={t("noResults.title")}
        description={t("noResults.description", { q })}
      />
    ) : (
      <EmptyState
        icon={CarFrontIcon}
        title={t("empty.title")}
        description={t("empty.description")}
        action={
          <Link href="/vehicles/new" className={buttonVariants()}>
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
            <TableHead className="px-4">{t("columns.plate")}</TableHead>
            <TableHead>{t("columns.vehicle")}</TableHead>
            <TableHead>{t("columns.owner")}</TableHead>
            <TableHead>{t("columns.lastVisit")}</TableHead>
            <TableHead className="px-4 text-right">{t("columns.mileage")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((vehicle) => (
            <TableRow key={vehicle.id}>
              <TableCell className="px-4 py-3">
                <Link
                  href={`/vehicles/${vehicle.id}`}
                  className="inline-block rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring"
                  aria-label={[
                    vehicle.plate_number,
                    vehicle.plate_province,
                    vehicle.brand,
                    vehicle.model,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <Plate
                    plateType={vehicle.plate_type}
                    plateNumber={vehicle.plate_number}
                    province={vehicle.plate_province}
                  />
                </Link>
              </TableCell>
              <TableCell>
                <Link
                  href={`/vehicles/${vehicle.id}`}
                  className="font-medium text-link underline-offset-4 hover:underline"
                >
                  {[vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(" ")}
                </Link>
                {vehicle.color && <div className="text-muted-foreground">{vehicle.color}</div>}
              </TableCell>
              <TableCell>
                {vehicle.customers ? (
                  <Link
                    href={`/customers/${vehicle.customers.id}`}
                    className="text-link underline-offset-4 hover:underline"
                  >
                    {vehicle.customers.full_name}
                  </Link>
                ) : (
                  tc("notSet")
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {vehicle.vehicle_last_visit_at
                  ? formatDate(vehicle.vehicle_last_visit_at, locale)
                  : tc("notSet")}
              </TableCell>
              <TableCell className="px-4 text-right whitespace-nowrap tabular-nums">
                {vehicle.vehicle_last_mileage != null
                  ? tc("km", { km: vehicle.vehicle_last_mileage })
                  : tc("notSet")}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Pagination pathname="/vehicles" page={page} total={total} q={q} />
    </>
  );
}
