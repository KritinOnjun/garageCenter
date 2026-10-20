import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DashboardStats,
  InShopBoard,
  ServiceDueList,
} from "@/features/dashboard/components/dashboard-view";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format/date";
import type { AppLocale } from "@/i18n/routing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dashboard");
  return { title: t("title") };
}

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  return (
    <>
      <PageHeader
        title={t("title")}
        description={
          <Suspense fallback={<Skeleton className="h-6 w-80" />}>
            <Welcome />
          </Suspense>
        }
      />
      <div className="grid gap-6">
        <Suspense fallback={<StatsSkeleton />}>
          <Signed>
            <DashboardStats />
          </Signed>
        </Suspense>
        <div className="grid gap-6 xl:grid-cols-2">
          <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
            <Signed>
              <InShopBoard />
            </Signed>
          </Suspense>
          <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
            <Signed>
              <ServiceDueList />
            </Signed>
          </Suspense>
        </div>
      </div>
    </>
  );
}

/** Each dashboard block checks the session itself (they stream in independently). */
async function Signed({ children }: { children: React.ReactNode }) {
  await requireUser();
  return children;
}

async function Welcome() {
  const user = await requireUser();
  const [t, locale] = await Promise.all([
    getTranslations("dashboard"),
    getLocale() as Promise<AppLocale>,
  ]);
  return (
    <span>
      {t("welcome", { name: user.displayName })} ·{" "}
      {t("today", { date: formatDate(new Date(), locale, "long") })}
    </span>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-28 rounded-xl" />
      ))}
    </div>
  );
}
