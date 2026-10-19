import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireOwner } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("settings") };
}

export default function SettingsPage() {
  const t = useTranslations("nav");
  return (
    <>
      <PageHeader title={t("settings")} />
      <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
        <OwnerSettings />
      </Suspense>
    </>
  );
}

// Owner only: staff are redirected to the dashboard.
async function OwnerSettings() {
  await requireOwner();
  return <ComingSoon />;
}
