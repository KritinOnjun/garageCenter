import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/display/detail-skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { EditVehicleForm } from "@/features/vehicles/components/vehicle-form";
import { getVehicleForEdit, getVehicleReferenceData } from "@/features/vehicles/queries";
import { requireUser } from "@/lib/auth/session";
import { isUuid } from "@/lib/pagination";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("vehicles");
  return { title: t("editTitle") };
}

export default function EditVehiclePage({ params }: PageProps<"/[locale]/vehicles/[id]/edit">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <EditVehicleContent params={params} />
    </Suspense>
  );
}

async function EditVehicleContent({
  params,
}: Pick<PageProps<"/[locale]/vehicles/[id]/edit">, "params">) {
  await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [vehicle, reference, t] = await Promise.all([
    getVehicleForEdit(id),
    getVehicleReferenceData(),
    getTranslations("vehicles"),
  ]);
  if (!vehicle) notFound();
  const name = [vehicle.plate_number, vehicle.brand, vehicle.model].filter(Boolean).join(" ");
  return (
    <>
      <PageHeader back={{ href: `/vehicles/${id}`, label: name }} title={t("editTitle")} />
      <EditVehicleForm
        key={id}
        vehicleId={id}
        provinces={reference.provinces}
        brands={reference.brands}
        defaultValues={{
          brand: vehicle.brand,
          model: vehicle.model,
          year: vehicle.year != null ? String(vehicle.year) : "",
          color: vehicle.color ?? "",
          vin: vehicle.vin ?? "",
          plate_type: vehicle.plate_type,
          plate_number: vehicle.plate_number ?? "",
          plate_province: vehicle.plate_province ?? "กรุงเทพมหานคร",
          note: vehicle.note ?? "",
        }}
      />
    </>
  );
}
