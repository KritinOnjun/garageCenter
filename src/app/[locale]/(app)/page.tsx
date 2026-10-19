import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ComingSoon } from "@/components/layout/coming-soon";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format/date";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dashboard");
  return { title: t("title") };
}

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  return (
    <>
      <PageHeader title={t("title")} />
      <Suspense fallback={<Skeleton className="h-24 w-full max-w-xl rounded-xl" />}>
        <Welcome />
      </Suspense>
      <ComingSoon className="mt-6" />
    </>
  );
}

async function Welcome() {
  const user = await requireUser();
  const [t, locale] = await Promise.all([getTranslations("dashboard"), getLocale()]);
  return (
    <section className="max-w-xl rounded-xl bg-white p-6 ring-1 ring-slate-200">
      <p className="text-xl font-semibold">{t("welcome", { name: user.displayName })}</p>
      <p className="text-muted-foreground">
        {t("today", { date: formatDate(new Date(), locale, "long") })}
      </p>
    </section>
  );
}
