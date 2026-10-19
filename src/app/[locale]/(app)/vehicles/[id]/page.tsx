import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/display/detail-skeleton";
import { VehicleDetailView } from "@/features/vehicles/components/vehicle-detail";
import { getVehicleDetail } from "@/features/vehicles/queries";
import { requireUser } from "@/lib/auth/session";
import { isUuid } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("vehicles");
  return { title: t("title") };
}

export default function VehiclePage({ params }: PageProps<"/[locale]/vehicles/[id]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <VehicleContent params={params} />
    </Suspense>
  );
}

async function VehicleContent({ params }: Pick<PageProps<"/[locale]/vehicles/[id]">, "params">) {
  await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const detail = await getVehicleDetail(id);
  if (!detail) notFound();
  return <VehicleDetailView detail={detail} />;
}
