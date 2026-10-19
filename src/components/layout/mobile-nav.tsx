"use client";

import { MenuIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SidebarNavActive } from "./sidebar-nav";

/** Below 1024px the sidebar becomes a slide-out drawer. */
export function MobileNav({ showOwnerItems }: { showOwnerItems: boolean }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" className="hover:bg-brand-400" />}>
        <MenuIcon className="size-6" aria-hidden />
        <span className="sr-only">{t("nav.openMenu")}</span>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0" closeLabel={t("nav.closeMenu")}>
        <SheetTitle className="border-b bg-brand-500 px-4 py-4 text-lg font-semibold">
          {t("common.appName")}
        </SheetTitle>
        <SidebarNavActive showOwnerItems={showOwnerItems} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
