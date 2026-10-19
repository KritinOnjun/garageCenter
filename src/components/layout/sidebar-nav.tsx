"use client";

import { ClipboardPlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import { activeNavHref, NAV_ITEMS, NEW_JOB_HREF, type NavItem } from "./nav-items";

type SidebarNavProps = {
  showOwnerItems: boolean;
  /** Called after a link is clicked (closes the mobile drawer). */
  onNavigate?: () => void;
};

/** Sidebar with the current page highlighted (reads the URL: render inside <Suspense>). */
export function SidebarNavActive(props: SidebarNavProps) {
  return <SidebarNav {...props} active={activeNavHref(usePathname())} />;
}

/** Sidebar links; `active` is the highlighted href (none while the URL is unknown). */
export function SidebarNav({
  showOwnerItems,
  onNavigate,
  active,
}: SidebarNavProps & { active?: string }) {
  const t = useTranslations("nav");
  const mainItems = NAV_ITEMS.filter((item) => !item.ownerOnly);
  const ownerItems = showOwnerItems ? NAV_ITEMS.filter((item) => item.ownerOnly) : [];

  const renderItem = (item: NavItem) => {
    const isActive = active === item.href;
    const Icon = item.icon;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onNavigate}
          aria-current={isActive ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-base font-medium text-slate-700 outline-none hover:bg-brand-50 hover:text-slate-900 focus-visible:ring-3 focus-visible:ring-ring",
            // Light fill + brand bar, so it doesn't look like the solid "New job" button above.
            isActive &&
              "bg-brand-100 font-semibold text-slate-900 shadow-[inset_4px_0_0_var(--color-brand-500)] hover:bg-brand-100",
          )}
        >
          <Icon className="size-5 shrink-0" aria-hidden />
          {t(item.labelKey)}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label={t("label")} className="flex h-full flex-col gap-4 p-3">
      <Button
        size="lg"
        className="w-full justify-start"
        nativeButton={false}
        render={
          <Link
            href={NEW_JOB_HREF}
            onClick={onNavigate}
            aria-current={active === NEW_JOB_HREF ? "page" : undefined}
          />
        }
      >
        <ClipboardPlusIcon data-icon="inline-start" className="size-5" aria-hidden />
        {t("newJob")}
      </Button>
      <ul className="flex flex-col gap-1">{mainItems.map(renderItem)}</ul>
      {ownerItems.length > 0 && (
        <ul className="mt-auto flex flex-col gap-1 border-t pt-3">{ownerItems.map(renderItem)}</ul>
      )}
    </nav>
  );
}
