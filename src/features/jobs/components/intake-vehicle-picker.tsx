"use client";

import { useQuery } from "@tanstack/react-query";
import { PlusIcon, SearchIcon, TriangleAlertIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { Plate } from "@/components/display/plate";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { NewVehicleForm } from "@/features/vehicles/components/vehicle-form";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format/date";
import type { IntakeVehicle } from "../vehicle-option";

const DEBOUNCE_MS = 250;

export async function fetchVehicles(params: Record<string, string>): Promise<IntakeVehicle[]> {
  const response = await fetch(`/api/vehicles/lookup?${new URLSearchParams(params)}`);
  if (!response.ok) throw new Error(`vehicle lookup failed: ${response.status}`);
  return ((await response.json()) as { vehicles: IntakeVehicle[] }).vehicles;
}

/** The chosen vehicle, as a summary card (plate, car, owner, last visit / mileage, open job). */
export function VehicleSummary({
  vehicle,
  action,
}: {
  vehicle: IntakeVehicle;
  action?: React.ReactNode;
}) {
  const t = useTranslations("jobs.intake");
  const locale = useLocale() as AppLocale;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-4 rounded-lg bg-brand-50 p-4 ring-1 ring-brand-200">
        <Plate
          plateType={vehicle.plate_type}
          plateNumber={vehicle.plate_number}
          province={vehicle.plate_province}
          size="lg"
        />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-lg font-semibold">
            {[vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(" ")}
          </span>
          {vehicle.owner && (
            <span>
              {vehicle.owner.full_name} · {vehicle.owner.phone_1}
            </span>
          )}
          <span className="text-muted-foreground">
            {vehicle.last_visit_at
              ? [
                  t("lastVisit", { date: formatDate(vehicle.last_visit_at, locale) }),
                  vehicle.last_mileage != null
                    ? t("lastMileage", { km: vehicle.last_mileage })
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : t("firstVisit")}
          </span>
        </span>
        {action}
      </div>
      {vehicle.open_job && (
        <p
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-amber-900 ring-1 ring-amber-300"
        >
          <TriangleAlertIcon className="size-5 shrink-0" aria-hidden />
          {t("openJob", { number: vehicle.open_job.job_number })}
          <Link
            href={`/jobs/${vehicle.open_job.id}`}
            className="font-medium underline underline-offset-4"
          >
            {t("viewOpenJob")}
          </Link>
        </p>
      )}
    </div>
  );
}

type IntakeVehiclePickerProps = {
  provinces: string[];
  brands: string[];
  onSelect: (vehicle: IntakeVehicle) => void;
};

/** Step 1: find the car by plate / VIN / owner name or phone, or add a new car and owner. */
export function IntakeVehiclePicker({ provinces, brands, onSelect }: IntakeVehiclePickerProps) {
  const t = useTranslations("jobs.intake");
  const inputId = useId();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const { data, isFetching, isError } = useQuery({
    queryKey: ["intake-vehicles", query],
    queryFn: () => fetchVehicles({ q: query }),
    enabled: query.length >= 2,
    staleTime: 10_000,
  });

  async function selectCreated(vehicleId: string) {
    const [vehicle] = await fetchVehicles({ id: vehicleId });
    if (vehicle) {
      setAdding(false);
      setInput("");
      onSelect(vehicle);
    }
  }

  if (adding) {
    return (
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">{t("newVehicleTitle")}</h3>
          <Button variant="outline" onClick={() => setAdding(false)}>
            {t("backToSearch")}
          </Button>
        </div>
        <NewVehicleForm
          provinces={provinces}
          brands={brands}
          onCreated={selectCreated}
          onCancel={() => setAdding(false)}
        />
      </div>
    );
  }

  const results = query.length >= 2 ? (data ?? []) : [];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-0 flex-1 gap-2">
          <label htmlFor={inputId} className="font-medium">
            {t("searchLabel")}
          </label>
          <div className="relative">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-slate-500"
              aria-hidden
            />
            <input
              id={inputId}
              type="search"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t("searchPlaceholder")}
              autoComplete="off"
              autoFocus
              className="h-12 w-full rounded-lg border border-input bg-background pr-10 pl-10 text-lg outline-none placeholder:text-base placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring"
            />
            {isFetching && (
              <Spinner className="absolute top-1/2 right-3 size-5 -translate-y-1/2 text-slate-500" />
            )}
          </div>
        </div>
        <Button variant="outline" size="lg" onClick={() => setAdding(true)}>
          <PlusIcon data-icon="inline-start" aria-hidden />
          {t("newVehicle")}
        </Button>
      </div>

      <div aria-live="polite">
        {input.trim().length > 0 && input.trim().length < 2 ? (
          <p className="text-muted-foreground">{t("typeMore")}</p>
        ) : isError ? (
          <p className="text-red-800">{t("lookupFailed")}</p>
        ) : query.length >= 2 && data && results.length === 0 ? (
          <p className="text-muted-foreground">{t("noMatches")}</p>
        ) : results.length > 0 ? (
          <ul className="grid gap-2">
            {results.map((vehicle) => (
              <li key={vehicle.id}>
                <button
                  type="button"
                  onClick={() => onSelect(vehicle)}
                  className="flex w-full flex-wrap items-center gap-4 rounded-lg bg-white p-3 text-left ring-1 ring-slate-200 outline-none hover:bg-brand-50 focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <Plate
                    plateType={vehicle.plate_type}
                    plateNumber={vehicle.plate_number}
                    province={vehicle.plate_province}
                  />
                  <span className="grid min-w-0 flex-1">
                    <span className="font-medium">
                      {[vehicle.brand, vehicle.model, vehicle.year].filter(Boolean).join(" ")}
                    </span>
                    <span className="text-muted-foreground">
                      {[vehicle.owner?.full_name, vehicle.owner?.phone_1, vehicle.color]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
