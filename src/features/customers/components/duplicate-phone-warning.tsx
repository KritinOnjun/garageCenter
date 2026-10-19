"use client";

import { useQuery } from "@tanstack/react-query";
import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CustomerOption } from "@/app/api/customers/lookup/route";
import { Link } from "@/i18n/navigation";
import { isValidPhone } from "@/lib/schema-helpers";
import { normalizePhone } from "@/lib/normalize";

async function fetchByPhone(phone: string, excludeId?: string): Promise<CustomerOption[]> {
  const params = new URLSearchParams({ phone });
  if (excludeId) params.set("exclude", excludeId);
  const response = await fetch(`/api/customers/lookup?${params}`);
  if (!response.ok) return [];
  return ((await response.json()) as { customers: CustomerOption[] }).customers;
}

/** Warns (never blocks) when another customer already has this phone number. */
export function DuplicatePhoneWarning({ phone, excludeId }: { phone: string; excludeId?: string }) {
  const t = useTranslations("customers");
  const digits = isValidPhone(phone) ? normalizePhone(phone) : null;
  const { data } = useQuery({
    queryKey: ["customer-by-phone", digits, excludeId],
    queryFn: () => fetchByPhone(digits!, excludeId),
    enabled: digits !== null,
    staleTime: 10_000,
  });
  const match = digits ? data?.[0] : undefined;
  if (!match) return null;

  return (
    <p
      role="status"
      className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-amber-50 px-3 py-2 text-amber-900 ring-1 ring-amber-300"
    >
      <TriangleAlertIcon className="size-5 shrink-0" aria-hidden />
      <span>{t("duplicatePhone", { name: match.full_name })}</span>
      <Link
        href={`/customers/${match.id}`}
        className="font-medium underline underline-offset-4"
        target="_blank"
      >
        {t("viewExisting")}
      </Link>
    </p>
  );
}
