import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ShopForm } from "@/features/settings/components/shop-form";
import { UsersTable } from "@/features/settings/components/users-table";
import { getShopSettings, listUsers } from "@/features/settings/queries";
import { requireOwner } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("settings") };
}

const SECTION = "grid gap-5 rounded-xl bg-white p-5 ring-1 ring-slate-200 md:p-6";

export default function SettingsPage() {
  const t = useTranslations();
  return (
    <>
      <PageHeader title={t("nav.settings")} />
      <div className="grid max-w-5xl gap-6">
        <section className={SECTION} aria-labelledby="settings-users">
          <div>
            <h2 id="settings-users" className="text-xl font-semibold">
              {t("settings.users.title")}
            </h2>
            <p className="text-muted-foreground">{t("settings.users.description")}</p>
          </div>
          <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
            <Users />
          </Suspense>
        </section>
        <section className={SECTION} aria-labelledby="settings-shop">
          <div>
            <h2 id="settings-shop" className="text-xl font-semibold">
              {t("settings.shop.title")}
            </h2>
            <p className="text-muted-foreground">{t("settings.shop.description")}</p>
          </div>
          <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
            <Shop />
          </Suspense>
        </section>
      </div>
    </>
  );
}

// Owner only: staff are redirected to the dashboard (checked in each section,
// so nothing owner-only is fetched for staff).
async function Users() {
  const owner = await requireOwner();
  const users = await listUsers();
  return <UsersTable users={users} currentUserId={owner.id} />;
}

async function Shop() {
  await requireOwner();
  const shop = await getShopSettings();
  return (
    <ShopForm
      defaultValues={{
        shop_name: shop?.shop_name ?? "",
        shop_name_en: shop?.shop_name_en ?? "",
        address: shop?.address ?? "",
        phone: shop?.phone ?? "",
        tax_id: shop?.tax_id ?? "",
      }}
    />
  );
}
