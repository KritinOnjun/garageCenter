import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/display/detail-skeleton";
import { CustomerDetailView } from "@/features/customers/components/customer-detail";
import { getCustomerDetail } from "@/features/customers/queries";
import { requireUser } from "@/lib/auth/session";
import { isUuid } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("customers");
  return { title: t("title") };
}

export default function CustomerPage({ params }: PageProps<"/[locale]/customers/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <CustomerContent params={params} />
    </Suspense>
  );
}

async function CustomerContent({ params }: Pick<PageProps<"/[locale]/customers/[id]">, "params">) {
  await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const detail = await getCustomerDetail(id);
  if (!detail) notFound();
  return <CustomerDetailView detail={detail} />;
}
