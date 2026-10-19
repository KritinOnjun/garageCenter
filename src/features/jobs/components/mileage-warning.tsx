"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseMileage } from "../schema";

/** Warning (never an error) when the typed mileage is lower than the car's previous visit. */
export function MileageWarning({ value, previous }: { value: string; previous: number | null }) {
  const t = useTranslations("jobs.intake");
  const typed = parseMileage(value ?? "");
  if (previous === null || typed === null || typed >= previous) return null;
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-amber-900 ring-1 ring-amber-300"
    >
      <TriangleAlertIcon className="size-5 shrink-0" aria-hidden />
      {t("mileageLower", { km: previous })}
    </p>
  );
}
