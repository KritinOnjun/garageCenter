import type { Metadata } from "next";
import { CarFrontIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ListSearch, ListSearchFallback } from "@/components/list/list-search";
import { TableSkeleton } from "@/components/list/table-skeleton";
import { buttonVariants } from "@/components/ui/button";
import { VehiclesTable } from "@/features/vehicles/components/vehicles-table";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/session";
import { parsePage, parseQuery } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("vehicles");
  return { title: t("title") };
}

export default function VehiclesPage({ searchParams }: PageProps<"/[locale]/vehicles">) {
  const t = useTranslations("vehicles");
  return (
    <>
      <PageHeader
        title={t("title")}
        actions={
          <Link href="/vehicles/new" className={buttonVariants({ size: "lg" })}>
            <CarFrontIcon data-icon="inline-start" aria-hidden />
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
        <Suspense fallback={<TableSkeleton columns={5} />}>
          <VehiclesList searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}

async function VehiclesList({
  searchParams,
}: Pick<PageProps<"/[locale]/vehicles">, "searchParams">) {
  await requireUser();
  const params = await searchParams;
  return <VehiclesTable q={parseQuery(params.q)} page={parsePage(params.page)} />;
}
