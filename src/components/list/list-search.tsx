"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Spinner } from "@/components/ui/spinner";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const DEBOUNCE_MS = 300;

/** Search box for list pages, kept in the URL as ?q= (page resets to 1). */
export function ListSearch({ label, placeholder }: { label: string; placeholder: string }) {
  const t = useTranslations("common");
  const id = useId();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  const [value, setValue] = useState(urlQuery);
  const [shownQuery, setShownQuery] = useState(urlQuery);
  const [isPending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Back/forward or a link changed ?q=: show it (adjusting state during render).
  if (urlQuery !== shownQuery) {
    setShownQuery(urlQuery);
    setValue(urlQuery);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function navigate(next: string) {
    clearTimeout(timer.current);
    const q = next.trim();
    if (q === urlQuery) return;
    startTransition(() => {
      router.replace(q ? { pathname, query: { q } } : pathname, { scroll: false });
    });
  }

  function onChange(next: string) {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => navigate(next), DEBOUNCE_MS);
  }

  return (
    <form
      role="search"
      className="relative w-full max-w-xl"
      onSubmit={(event) => {
        event.preventDefault();
        navigate(value);
      }}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-slate-500"
        aria-hidden
      />
      <input
        id={id}
        type="search"
        value={value}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.preventDefault();
            onChange("");
            navigate("");
          }
        }}
        className="h-11 w-full rounded-lg border border-input bg-background pr-20 pl-10 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
        <Spinner className={cn("size-5 text-slate-500", !isPending && "invisible")} />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange("");
              navigate("");
            }}
            className="flex size-8 items-center justify-center rounded-md text-slate-600 outline-none hover:bg-slate-100 focus-visible:ring-3 focus-visible:ring-ring"
          >
            <XIcon className="size-5" aria-hidden />
            <span className="sr-only">{t("clearSearch")}</span>
          </button>
        )}
      </div>
    </form>
  );
}

export function ListSearchFallback() {
  return <div className="h-11 w-full max-w-xl rounded-lg border border-input bg-background" />;
}
