"use client";

import { SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/**
 * Global search box (results arrive in Phase 6).
 * Shortcuts use the physical key (`event.code`): on the Thai Kedmanee layout
 * the "/" key types "ฝ", so `event.key === "/"` would never fire for Thai typists.
 */
export function SearchBox({ className }: { className?: string }) {
  const t = useTranslations("search");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const slash =
        event.code === "Slash" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !isTypingTarget(event.target);
      const ctrlK = event.code === "KeyK" && (event.ctrlKey || event.metaKey);
      if (slash || ctrlK) {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <form
      role="search"
      className={cn("relative", className)}
      onSubmit={(event) => event.preventDefault()}
    >
      <label htmlFor="global-search" className="sr-only">
        {t("label")}
      </label>
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-slate-500"
        aria-hidden
      />
      <input
        ref={inputRef}
        id="global-search"
        type="search"
        autoComplete="off"
        placeholder={t("placeholder")}
        aria-describedby="global-search-hint"
        onKeyDown={(event) => {
          if (event.key === "Escape") event.currentTarget.blur();
        }}
        className="h-11 w-full rounded-lg border border-slate-900/15 bg-white pr-12 pl-10 text-base text-slate-900 shadow-sm outline-none placeholder:text-slate-500 focus-visible:ring-3 focus-visible:ring-slate-900"
      />
      <kbd
        className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-slate-300 bg-slate-50 px-1.5 text-sm text-slate-600 sm:block"
        aria-hidden
      >
        /
      </kbd>
      <span id="global-search-hint" className="sr-only">
        {t("shortcutHint")}
      </span>
    </form>
  );
}
