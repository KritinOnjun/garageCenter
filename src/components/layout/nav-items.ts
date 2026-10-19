import {
  CarFrontIcon,
  LayoutDashboardIcon,
  ReceiptTextIcon,
  SettingsIcon,
  UsersIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";
import type messages from "../../../messages/th.json";

export type NavKey = keyof (typeof messages)["nav"];

export type NavItem = {
  href: string;
  labelKey: NavKey;
  icon: LucideIcon;
  ownerOnly?: boolean;
};

export const NEW_JOB_HREF = "/jobs/new";

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", labelKey: "dashboard", icon: LayoutDashboardIcon },
  { href: "/jobs", labelKey: "jobs", icon: WrenchIcon },
  { href: "/customers", labelKey: "customers", icon: UsersIcon },
  { href: "/vehicles", labelKey: "vehicles", icon: CarFrontIcon },
  { href: "/invoices", labelKey: "invoices", icon: ReceiptTextIcon },
  { href: "/settings", labelKey: "settings", icon: SettingsIcon, ownerOnly: true },
];

/** The nav href that best matches the current (locale-less) pathname: the longest prefix wins. */
export function activeNavHref(pathname: string): string | undefined {
  const hrefs = [NEW_JOB_HREF, ...NAV_ITEMS.map((item) => item.href)];
  return hrefs
    .filter((href) =>
      href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`),
    )
    .sort((a, b) => b.length - a.length)[0];
}
