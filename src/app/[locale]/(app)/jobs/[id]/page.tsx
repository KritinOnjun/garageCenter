import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/display/detail-skeleton";
import { JobDetailView } from "@/features/jobs/components/job-detail";
import { getJobDetail } from "@/features/jobs/queries";
import { requireUser } from "@/lib/auth/session";
import { isUuid } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("jobs");
  return { title: t("title") };
}

export default function JobPage({ params }: PageProps<"/[locale]/jobs/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <JobContent params={params} />
    </Suspense>
  );
}

async function JobContent({ params }: Pick<PageProps<"/[locale]/jobs/[id]">, "params">) {
  await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const detail = await getJobDetail(id);
  if (!detail) notFound();
  return <JobDetailView detail={detail} />;
}
