"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense, useTransition } from "react";
import { cn } from "@/lib/utils";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";

/** ไทย / English toggle. Keeps the current page and query; next-intl stores the choice in the locale cookie. */
export function LanguageSwitcher({ className }: { className?: string }) {
  // The current path is only known at request time on dynamic routes.
  return (
    <Suspense fallback={<LanguageButtons className={className} disabled />}>
      <LanguageSwitcherWithPath className={className} />
    </Suspense>
  );
}

function LanguageSwitcherWithPath({ className }: { className?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function switchTo(nextLocale: AppLocale) {
    if (nextLocale === locale) return;
    startTransition(() => {
      router.replace(`${pathname}${window.location.search}`, { locale: nextLocale });
    });
  }

  return <LanguageButtons className={className} disabled={isPending} onSwitch={switchTo} />;
}

function LanguageButtons({
  className,
  disabled,
  onSwitch,
}: {
  className?: string;
  disabled: boolean;
  onSwitch?: (locale: AppLocale) => void;
}) {
  const t = useTranslations("language");
  const locale = useLocale();
  return (
    <div
      role="group"
      aria-label={t("label")}
      className={cn("inline-flex rounded-lg bg-white/60 p-0.5 ring-1 ring-slate-900/20", className)}
    >
      {routing.locales.map((option) => {
        const selected = option === locale;
        return (
          <button
            key={option}
            type="button"
            lang={option}
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onSwitch?.(option)}
            className={cn(
              "h-9 min-w-14 rounded-md px-3 text-sm font-medium text-slate-900 outline-none focus-visible:ring-3 focus-visible:ring-slate-900 disabled:opacity-60",
              selected ? "bg-slate-900 text-white" : "hover:bg-white",
            )}
          >
            {t(option)}
          </button>
        );
      })}
    </div>
  );
}
