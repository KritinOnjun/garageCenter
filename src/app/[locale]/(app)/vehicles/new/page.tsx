import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/display/detail-skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { NewVehicleForm } from "@/features/vehicles/components/vehicle-form";
import { getOwnerOption, getVehicleReferenceData } from "@/features/vehicles/queries";
import { requireUser } from "@/lib/auth/session";
import { isUuid, parseQuery } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("vehicles");
  return { title: t("newTitle") };
}

export default function NewVehiclePage({ searchParams }: PageProps<"/[locale]/vehicles/new">) {
  const t = useTranslations("vehicles");
  return (
    <>
      <PageHeader back={{ href: "/vehicles", label: t("title") }} title={t("newTitle")} />
      <Suspense fallback={<DetailSkeleton />}>
        <NewVehicleContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewVehicleContent({
  searchParams,
}: Pick<PageProps<"/[locale]/vehicles/new">, "searchParams">) {
  await requireUser();
  const customerId = parseQuery((await searchParams).customer);
  const [reference, owner] = await Promise.all([
    getVehicleReferenceData(),
    isUuid(customerId) ? getOwnerOption(customerId) : null,
  ]);
  return (
    <NewVehicleForm
      // A different preselected owner must start a fresh form (the page stays mounted).
      key={owner?.id ?? "none"}
      provinces={reference.provinces}
      brands={reference.brands}
      initialOwner={owner ?? undefined}
    />
  );
}
