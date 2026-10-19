import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { DetailSkeleton } from "@/components/display/detail-skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { IntakeForm } from "@/features/jobs/components/intake-form";
import { INTAKE_VEHICLE_COLUMNS, type IntakeVehicle } from "@/features/jobs/vehicle-option";
import { getVehicleReferenceData } from "@/features/vehicles/queries";
import { requireUser } from "@/lib/auth/session";
import { isUuid, parseQuery } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("jobs.intake");
  return { title: t("title") };
}

export default function NewJobPage({ searchParams }: PageProps<"/[locale]/jobs/new">) {
  const t = useTranslations("jobs");
  return (
    <>
      <PageHeader back={{ href: "/jobs", label: t("title") }} title={t("intake.title")} />
      <Suspense fallback={<DetailSkeleton />}>
        <IntakeContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** ?vehicle=<id> (from a vehicle page) preselects the car. */
async function loadVehicle(id: string): Promise<IntakeVehicle | undefined> {
  if (!isUuid(id)) return undefined;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehicles")
    .select(INTAKE_VEHICLE_COLUMNS)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return undefined;
  return {
    id: data.id,
    plate_type: data.plate_type,
    plate_number: data.plate_number,
    plate_province: data.plate_province,
    brand: data.brand,
    model: data.model,
    year: data.year,
    color: data.color,
    last_mileage: data.vehicle_last_mileage,
    last_visit_at: data.vehicle_last_visit_at,
    owner: data.customers,
    open_job: data.open_job,
  };
}

async function IntakeContent({
  searchParams,
}: Pick<PageProps<"/[locale]/jobs/new">, "searchParams">) {
  await requireUser();
  const vehicleId = parseQuery((await searchParams).vehicle);
  const [reference, vehicle] = await Promise.all([
    getVehicleReferenceData(),
    loadVehicle(vehicleId),
  ]);
  return (
    <IntakeForm
      // A different preselected car must start a fresh form (the page stays mounted).
      key={vehicle?.id ?? "none"}
      provinces={reference.provinces}
      brands={reference.brands}
      initialVehicle={vehicle}
    />
  );
}
