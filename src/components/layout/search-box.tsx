"use client";

import { useQuery } from "@tanstack/react-query";
import { CarFrontIcon, SearchIcon, UserIcon, WrenchIcon, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { JobStatusBadge } from "@/components/display/status-badges";
import { Spinner } from "@/components/ui/spinner";
import { highlight } from "@/features/search/highlight";
import { SEARCH_KINDS, type SearchKind, type SearchResult } from "@/features/search/types";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format/date";
import { cn } from "@/lib/utils";
import type { Database } from "@/types/database";

const DEBOUNCE_MS = 250;

const KIND_ICON: Record<SearchKind, LucideIcon> = {
  customer: UserIcon,
  vehicle: CarFrontIcon,
  job: WrenchIcon,
};
const KIND_PATH: Record<SearchKind, "/customers" | "/vehicles" | "/jobs"> = {
  customer: "/customers",
  vehicle: "/vehicles",
  job: "/jobs",
};

/** Translation key of the label for a matched column (shown as "Phone: 081-…"). */
const FIELD_LABEL: Record<string, string> = {
  full_name: "customers.fields.fullName",
  phone_1: "customers.fields.phone1",
  phone_2: "customers.fields.phone2",
  address: "customers.fields.address",
  tax_id: "customers.fields.taxId",
  plate_number: "vehicles.fields.plateNumber",
  plate_province: "vehicles.fields.plateProvince",
  vin: "vehicles.fields.vin",
  brand: "vehicles.fields.brand",
  model: "vehicles.fields.model",
  color: "vehicles.fields.color",
  job_number: "jobs.columns.number",
  invoice_number: "bills.columns.number",
  customer_complaint: "jobs.detail.info.complaint",
  inspection_report: "jobs.detail.info.inspection",
};

/** Fields already shown as the result's title (no "matched in" line needed). */
const TITLE_FIELDS = new Set(["full_name", "plate_number", "job_number"]);

type Option =
  | { type: "result"; key: string; result: SearchResult }
  | { type: "seeAll"; key: string; kind: SearchKind };

async function search(q: string): Promise<SearchResult[]> {
  const response = await fetch(`/api/search?${new URLSearchParams({ q })}`);
  if (!response.ok) throw new Error(`search failed: ${response.status}`);
  return ((await response.json()) as { results: SearchResult[] }).results;
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

function Marked({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlight(text, query).map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded-sm bg-brand-200 px-0.5 text-slate-900">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}

/**
 * Global search in the top bar: plate, name, phone, VIN, job / bill number, complaint…
 * Shortcuts use the physical key (`event.code`): on the Thai Kedmanee layout the
 * "/" key types "ฝ", so `event.key === "/"` would never fire for Thai typists.
 */
export function SearchBox({ className }: { className?: string }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const optionId = (key: string) => `${listId}-${key}`;
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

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

  const enabled = query.length >= 2;
  const { data, isFetching, isError } = useQuery({
    queryKey: ["global-search", query],
    queryFn: () => search(query),
    enabled,
    staleTime: 15_000,
    placeholderData: (previous) => previous,
  });

  const groups = useMemo(
    () =>
      SEARCH_KINDS.map((kind) => ({
        kind,
        results: (enabled ? (data ?? []) : []).filter((r) => r.kind === kind),
      })).filter((group) => group.results.length > 0),
    [data, enabled],
  );
  const options = useMemo<Option[]>(
    () =>
      groups.flatMap((group) => [
        ...group.results.map((result) => ({
          type: "result" as const,
          key: `${result.kind}-${result.id}`,
          result,
        })),
        { type: "seeAll" as const, key: `all-${group.kind}`, kind: group.kind },
      ]),
    [groups],
  );
  const activeIndex = Math.min(active, Math.max(options.length - 1, 0));
  const showPopup = open && input.trim().length > 0;

  function go(option: Option) {
    setOpen(false);
    setInput("");
    setQuery("");
    inputRef.current?.blur();
    if (option.type === "result")
      router.push(`${KIND_PATH[option.result.kind]}/${option.result.id}`);
    else
      router.push({
        pathname: KIND_PATH[option.kind],
        query: { q: query, ...(option.kind === "job" ? { status: "all" } : {}) },
      });
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (options.length === 0) return;
      const delta = event.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + delta + options.length) % options.length);
    } else if (event.key === "Enter") {
      const option = options[activeIndex];
      if (showPopup && option) {
        event.preventDefault();
        go(option);
      }
    } else if (event.key === "Escape") {
      if (showPopup) setOpen(false);
      else {
        setInput("");
        event.currentTarget.blur();
      }
    }
  }

  const status = (() => {
    if (input.trim().length < 2) return t("search.typeMore");
    if (isError) return t("search.error");
    if (!data || (isFetching && options.length === 0)) return t("search.searching");
    if (options.length === 0) return t("search.noResults", { q: query });
    return null;
  })();

  return (
    <div role="search" className={cn("relative", className)}>
      <label htmlFor={`${listId}-input`} className="sr-only">
        {t("search.label")}
      </label>
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-slate-500"
        aria-hidden
      />
      <input
        ref={inputRef}
        id={`${listId}-input`}
        type="search"
        role="combobox"
        autoComplete="off"
        aria-expanded={showPopup}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          showPopup && options[activeIndex] ? optionId(options[activeIndex].key) : undefined
        }
        aria-describedby={`${listId}-hint`}
        placeholder={t("search.placeholder")}
        value={input}
        onChange={(event) => {
          setInput(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-11 w-full rounded-lg border border-slate-900/15 bg-white pr-12 pl-10 text-base text-slate-900 shadow-sm outline-none placeholder:text-slate-500 focus-visible:ring-3 focus-visible:ring-slate-900 [&::-webkit-search-cancel-button]:hidden"
      />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
        {isFetching && enabled ? (
          <Spinner className="size-5 text-slate-500" />
        ) : (
          <kbd
            className="hidden rounded border border-slate-300 bg-slate-50 px-1.5 text-sm text-slate-600 sm:block"
            aria-hidden
          >
            /
          </kbd>
        )}
      </span>
      <span id={`${listId}-hint`} className="sr-only">
        {t("search.shortcutHint")}
      </span>

      <div
        className={cn(
          "absolute top-full right-0 left-0 z-50 mt-2 max-h-[min(70vh,36rem)] overflow-y-auto rounded-xl bg-white p-2 text-slate-900 shadow-lg ring-1 ring-slate-900/10",
          !showPopup && "hidden",
        )}
        // Keep focus in the input while clicking a result.
        onMouseDown={(event) => event.preventDefault()}
      >
        {status && (
          <p role="status" className="px-3 py-2 text-muted-foreground">
            {status}
          </p>
        )}
        <div id={listId} role="listbox" aria-label={t("search.results")}>
          {groups.map((group) => {
            const Icon = KIND_ICON[group.kind];
            const groupLabel = t(`search.groups.${group.kind}`);
            return (
              <div
                key={group.kind}
                role="group"
                aria-labelledby={`${listId}-g-${group.kind}`}
                className="py-1"
              >
                <div
                  id={`${listId}-g-${group.kind}`}
                  className="flex items-center gap-2 px-3 py-1 text-sm font-semibold text-muted-foreground"
                >
                  <Icon className="size-4" aria-hidden />
                  {groupLabel}
                </div>
                {options
                  .filter(
                    (option) =>
                      (option.type === "result" ? option.result.kind : option.kind) === group.kind,
                  )
                  .map((option) => {
                    const index = options.indexOf(option);
                    const selected = index === activeIndex;
                    const common = {
                      id: optionId(option.key),
                      role: "option" as const,
                      "aria-selected": selected,
                      onMouseEnter: () => setActive(index),
                      onClick: () => go(option),
                      className: cn(
                        "flex w-full cursor-pointer items-start gap-3 rounded-lg px-3 py-2",
                        selected && "bg-brand-50 ring-1 ring-brand-300",
                      ),
                    };
                    if (option.type === "seeAll") {
                      return (
                        <div key={option.key} {...common}>
                          <span className="text-link">
                            {t("search.seeAll", { group: groupLabel })}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div key={option.key} {...common}>
                        <ResultBody result={option.result} query={query} locale={locale} />
                      </div>
                    );
                  })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ResultBody({
  result,
  query,
  locale,
}: {
  result: SearchResult;
  query: string;
  locale: AppLocale;
}) {
  const t = useTranslations();
  const { meta } = result;
  const fieldKey = FIELD_LABEL[result.matched_field];
  const showMatch = !TITLE_FIELDS.has(result.matched_field) && fieldKey;

  const secondary =
    result.kind === "customer"
      ? [meta.phone_1, meta.phone_2].filter(Boolean).join(" · ")
      : result.kind === "vehicle"
        ? [
            [meta.brand, meta.model, meta.year].filter(Boolean).join(" "),
            meta.plate_province,
            meta.customer_name,
          ]
            .filter(Boolean)
            .join(" · ")
        : [
            meta.plate_number,
            [meta.brand, meta.model].filter(Boolean).join(" "),
            meta.customer_name,
            meta.received_at ? formatDate(meta.received_at, locale) : null,
          ]
            .filter(Boolean)
            .join(" · ");

  return (
    <span className="grid min-w-0 flex-1 gap-0.5">
      <span className="flex flex-wrap items-center gap-2">
        <span className={cn("font-medium", result.kind === "job" && "font-mono")}>
          {TITLE_FIELDS.has(result.matched_field) ? (
            <Marked text={result.title} query={query} />
          ) : (
            result.title
          )}
        </span>
        {result.kind === "vehicle" && meta.plate_type === "red" && (
          <span className="rounded bg-red-700 px-1.5 text-sm text-white">{t("plate.red")}</span>
        )}
        {result.kind === "job" && meta.status && (
          <JobStatusBadge status={meta.status as Database["public"]["Enums"]["job_status"]} />
        )}
      </span>
      {secondary && <span className="truncate text-sm text-muted-foreground">{secondary}</span>}
      {showMatch && (
        <span className="truncate text-sm">
          <span className="text-muted-foreground">
            {t("search.matchedIn", { field: t(fieldKey as never) })}{" "}
          </span>
          <Marked text={result.matched_text} query={query} />
        </span>
      )}
    </span>
  );
}
