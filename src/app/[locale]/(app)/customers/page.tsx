import type { Metadata } from "next";
import { UserPlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ListSearch, ListSearchFallback } from "@/components/list/list-search";
import { TableSkeleton } from "@/components/list/table-skeleton";
import { buttonVariants } from "@/components/ui/button";
import { CustomersTable } from "@/features/customers/components/customers-table";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/session";
import { parsePage, parseQuery } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("customers");
  return { title: t("title") };
}

export default function CustomersPage({ searchParams }: PageProps<"/[locale]/customers">) {
  const t = useTranslations("customers");
  return (
    <>
      <PageHeader
        title={t("title")}
        actions={
          <Link href="/customers/new" className={buttonVariants({ size: "lg" })}>
            <UserPlusIcon data-icon="inline-start" aria-hidden />
            {t("new")}
          </Link>
        }
      />
      <div className="mb-4">
        <Suspense fallback={<ListSearchFallback />}>
          <ListSearch label={t("searchLabel")} placeholder={t("searchPlaceholder")} />
        </Suspense>
      </div>
      <section className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
        <Suspense fallback={<TableSkeleton columns={4} />}>
          <CustomersList searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}

async function CustomersList({
  searchParams,
}: Pick<PageProps<"/[locale]/customers">, "searchParams">) {
  await requireUser();
  const params = await searchParams;
  return <CustomersTable q={parseQuery(params.q)} page={parsePage(params.page)} />;
}
