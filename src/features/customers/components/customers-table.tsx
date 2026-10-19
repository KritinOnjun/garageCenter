import { UsersIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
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
import { buttonVariants } from "@/components/ui/button";
import { Link, redirect } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format/date";
import { pageCount } from "@/lib/pagination";
import { listCustomers } from "../queries";

export async function CustomersTable({ q, page }: { q: string; page: number }) {
  const [{ rows, total }, t, locale] = await Promise.all([
    listCustomers(q, page),
    getTranslations("customers"),
    getLocale() as Promise<AppLocale>,
  ]);

  if (rows.length === 0 && total > 0) {
    redirect({
      href: {
        pathname: "/customers",
        query: { ...(q ? { q } : {}), page: String(pageCount(total)) },
      },
      locale,
    });
  }
  if (rows.length === 0) {
    return q ? (
      <EmptyState
        icon={UsersIcon}
        title={t("noResults.title")}
        description={t("noResults.description", { q })}
      />
    ) : (
      <EmptyState
        icon={UsersIcon}
        title={t("empty.title")}
        description={t("empty.description")}
        action={
          <Link href="/customers/new" className={buttonVariants()}>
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
            <TableHead className="px-4">{t("columns.name")}</TableHead>
            <TableHead>{t("columns.phone")}</TableHead>
            <TableHead className="text-right">{t("columns.vehicles")}</TableHead>
            <TableHead className="px-4">{t("columns.lastVisit")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((customer) => (
            <TableRow key={customer.id}>
              <TableCell className="px-4 py-3">
                <Link
                  href={`/customers/${customer.id}`}
                  className="font-medium text-link underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
                >
                  {customer.full_name}
                </Link>
              </TableCell>
              <TableCell>
                <div>{customer.phone_1}</div>
                {customer.phone_2 && (
                  <div className="text-muted-foreground">{customer.phone_2}</div>
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {customer.vehicle_count ?? 0}
              </TableCell>
              <TableCell className="px-4">
                {customer.customer_last_visit_at
                  ? formatDate(customer.customer_last_visit_at, locale)
                  : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Pagination pathname="/customers" page={page} total={total} q={q} />
    </>
  );
}
