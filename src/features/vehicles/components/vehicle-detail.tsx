import { ClipboardPlusIcon, PencilIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CardSection, DetailList } from "@/components/display/card-section";
import { Plate } from "@/components/display/plate";
import { ConfirmDeleteButton } from "@/components/form/confirm-delete-button";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { deleteVehicle } from "../actions";
import type { VehicleDetail } from "../queries";
import { TransferDialog } from "./transfer-dialog";
import { VehicleTimeline } from "./vehicle-timeline";

export async function VehicleDetailView({ detail }: { detail: VehicleDetail }) {
  const [t, tc, tp] = await Promise.all([
    getTranslations("vehicles"),
    getTranslations("common"),
    getTranslations("plateType"),
  ]);
  const { vehicle } = detail;
  const owner = vehicle.customers;
  const dash = tc("notSet");
  const name = [vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(" ");
  const plateText =
    [vehicle.plate_number, vehicle.plate_province].filter(Boolean).join(" ") || name;
  const visits = detail.jobs.length;

  return (
    <>
      <PageHeader
        back={{ href: "/vehicles", label: t("title") }}
        title={
          <span className="flex flex-wrap items-center gap-4">
            <Plate
              plateType={vehicle.plate_type}
              plateNumber={vehicle.plate_number}
              province={vehicle.plate_province}
              size="lg"
            />
            <span>{name}</span>
          </span>
        }
        description={
          <>
            {t("detail.visits", { count: visits })}
            {vehicle.vehicle_last_mileage != null &&
              ` · ${t("detail.lastMileage")} ${tc("km", { km: vehicle.vehicle_last_mileage })}`}
          </>
        }
        actions={
          <>
            <Link
              href={{ pathname: "/jobs/new", query: { vehicle: vehicle.id } }}
              className={buttonVariants()}
            >
              <ClipboardPlusIcon data-icon="inline-start" aria-hidden />
              {t("detail.newJob")}
            </Link>
            <Link
              href={`/vehicles/${vehicle.id}/edit`}
              className={buttonVariants({ variant: "outline" })}
            >
              <PencilIcon data-icon="inline-start" aria-hidden />
              {tc("edit")}
            </Link>
            <TransferDialog vehicleId={vehicle.id} />
            <ConfirmDeleteButton
              action={deleteVehicle.bind(null, vehicle.id)}
              title={t("delete.title", { plate: plateText })}
              description={t("delete.description")}
              confirmLabel={t("delete.confirm")}
              successMessage={t("deleted")}
              redirectTo="/vehicles"
            />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <CardSection title={t("detail.info")}>
          <DetailList
            items={[
              { label: t("fields.plateType"), value: tp(vehicle.plate_type) },
              { label: t("fields.brand"), value: vehicle.brand },
              { label: t("fields.model"), value: vehicle.model },
              { label: t("fields.year"), value: vehicle.year ?? dash },
              { label: t("fields.color"), value: vehicle.color ?? dash },
              {
                label: t("fields.vin"),
                value: vehicle.vin ? (
                  <span className="font-mono tracking-wide">{vehicle.vin}</span>
                ) : (
                  dash
                ),
              },
              {
                label: t("detail.lastMileage"),
                value:
                  vehicle.vehicle_last_mileage != null
                    ? tc("km", { km: vehicle.vehicle_last_mileage })
                    : dash,
              },
              { label: t("fields.note"), value: vehicle.note ?? dash },
            ]}
          />
        </CardSection>
        <CardSection title={t("detail.owner")}>
          {owner ? (
            <div className="grid gap-2">
              <Link
                href={`/customers/${owner.id}`}
                className="text-lg font-medium text-link underline-offset-4 hover:underline"
              >
                {owner.full_name}
              </Link>
              {[owner.phone_1, owner.phone_2].filter(Boolean).map((phone) => (
                <a
                  key={phone}
                  href={`tel:${phone}`}
                  className="w-fit text-link underline-offset-4 hover:underline"
                >
                  {phone}
                </a>
              ))}
            </div>
          ) : (
            dash
          )}
        </CardSection>
      </div>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-semibold">{t("detail.history")}</h2>
        <VehicleTimeline detail={detail} />
      </section>
    </>
  );
}
