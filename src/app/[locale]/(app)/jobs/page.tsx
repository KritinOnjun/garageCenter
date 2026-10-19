import type { Metadata } from "next";
import { ClipboardPlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ListSearch, ListSearchFallback } from "@/components/list/list-search";
import { TableSkeleton } from "@/components/list/table-skeleton";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { JobFilterTabs, JobsTable } from "@/features/jobs/components/jobs-table";
import { parseJobFilter } from "@/features/jobs/queries";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/session";
import { parsePage, parseQuery } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("jobs");
  return { title: t("title") };
}

export default function JobsPage({ searchParams }: PageProps<"/[locale]/jobs">) {
  const t = useTranslations("jobs");
  return (
    <>
      <PageHeader
        title={t("title")}
        actions={
          <Link href="/jobs/new" className={buttonVariants({ size: "lg" })}>
            <ClipboardPlusIcon data-icon="inline-start" aria-hidden />
            {t("new")}
          </Link>
        }
      />
      <div className="mb-4 grid gap-3">
        <Suspense fallback={<ListSearchFallback />}>
          <ListSearch label={t("searchLabel")} placeholder={t("searchPlaceholder")} />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-10 w-96" />}>
          <Tabs searchParams={searchParams} />
        </Suspense>
      </div>
      <section className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
        <Suspense fallback={<TableSkeleton columns={6} />}>
          <JobsList searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}

async function Tabs({ searchParams }: Pick<PageProps<"/[locale]/jobs">, "searchParams">) {
  const params = await searchParams;
  return <JobFilterTabs filter={parseJobFilter(params.status)} q={parseQuery(params.q)} />;
}

async function JobsList({ searchParams }: Pick<PageProps<"/[locale]/jobs">, "searchParams">) {
  await requireUser();
  const params = await searchParams;
  return (
    <JobsTable
      q={parseQuery(params.q)}
      page={parsePage(params.page)}
      filter={parseJobFilter(params.status)}
    />
  );
}
