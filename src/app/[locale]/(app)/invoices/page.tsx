import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ListSearch, ListSearchFallback } from "@/components/list/list-search";
import { TableSkeleton } from "@/components/list/table-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BillFilterTabs,
  BillsTable,
  OutstandingSummary,
} from "@/features/bills/components/bills-table";
import { parseBillFilter } from "@/features/bills/queries";
import { requireUser } from "@/lib/auth/session";
import { parsePage, parseQuery } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("bills");
  return { title: t("title") };
}

export default function BillsPage({ searchParams }: PageProps<"/[locale]/invoices">) {
  const t = useTranslations("bills");
  return (
    <>
      <PageHeader title={t("title")} />
      <div className="mb-4 grid gap-3">
        <Suspense fallback={<Skeleton className="h-16 w-full max-w-md rounded-xl" />}>
          <Outstanding />
        </Suspense>
        <Suspense fallback={<ListSearchFallback />}>
          <ListSearch label={t("searchLabel")} placeholder={t("searchPlaceholder")} />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-10 w-96" />}>
          <Tabs searchParams={searchParams} />
        </Suspense>
      </div>
      <section className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
        <Suspense fallback={<TableSkeleton columns={7} />}>
          <BillsList searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}

async function Outstanding() {
  await requireUser();
  return <OutstandingSummary />;
}

async function Tabs({ searchParams }: Pick<PageProps<"/[locale]/invoices">, "searchParams">) {
  const params = await searchParams;
  return <BillFilterTabs filter={parseBillFilter(params.status)} q={parseQuery(params.q)} />;
}

async function BillsList({ searchParams }: Pick<PageProps<"/[locale]/invoices">, "searchParams">) {
  await requireUser();
  const params = await searchParams;
  return (
    <BillsTable
      q={parseQuery(params.q)}
      page={parsePage(params.page)}
      filter={parseBillFilter(params.status)}
    />
  );
}
