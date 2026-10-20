import { WrenchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getShopSettings } from "@/features/settings/queries";
import { Link } from "@/i18n/navigation";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { LanguageSwitcher } from "./language-switcher";
import { MobileNav } from "./mobile-nav";
import { SearchBox } from "./search-box";
import { SidebarNav, SidebarNavActive } from "./sidebar-nav";
import { UserMenu } from "./user-menu";

// The chrome is static and prerendered. Only the parts that depend on the
// signed-in user (owner-only links, user menu) stream in behind <Suspense>.

async function isOwner() {
  return (await getCurrentUser())?.role === "owner";
}

async function SidebarForUser() {
  return <SidebarNavActive showOwnerItems={await isOwner()} />;
}

async function MobileNavForUser() {
  return <MobileNav showOwnerItems={await isOwner()} />;
}

async function UserMenuForUser() {
  const { displayName, username, role } = await requireUser();
  return <UserMenu user={{ displayName, username, role }} />;
}

// The shop name from Settings; the app name until it loads (or if it fails).
async function ShopName() {
  const [shop, locale, t] = await Promise.all([
    getShopSettings().catch(() => null),
    getLocale(),
    getTranslations("common"),
  ]);
  const name = (locale === "en" && shop?.shop_name_en) || shop?.shop_name || t("appName");
  return <>{name}</>;
}

export function Sidebar() {
  return (
    <Suspense fallback={<SidebarNav showOwnerItems={false} />}>
      <SidebarForUser />
    </Suspense>
  );
}

export function TopBar() {
  const t = useTranslations("common");
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center gap-2 bg-brand-500 px-3 text-slate-900 shadow-sm sm:gap-3 lg:px-4">
      <div className="lg:hidden">
        <Suspense fallback={<MobileNav showOwnerItems={false} />}>
          <MobileNavForUser />
        </Suspense>
      </div>
      <Link
        href="/"
        className="flex shrink-0 items-center gap-2 rounded-lg px-1 text-lg font-semibold outline-none focus-visible:ring-3 focus-visible:ring-slate-900 lg:w-56"
      >
        <WrenchIcon className="size-6" aria-hidden />
        <span className="hidden max-w-44 truncate lg:inline">
          <Suspense fallback={t("appName")}>
            <ShopName />
          </Suspense>
        </span>
      </Link>
      <SearchBox className="max-w-2xl min-w-0 flex-1" />
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <LanguageSwitcher />
        <Suspense fallback={<Skeleton className="h-11 w-11 rounded-full bg-brand-400 md:w-40" />}>
          <UserMenuForUser />
        </Suspense>
      </div>
    </header>
  );
}
