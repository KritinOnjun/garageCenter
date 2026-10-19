"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { CustomerOption } from "@/app/api/customers/lookup/route";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";

const DEBOUNCE_MS = 250;

async function lookupCustomers(q: string): Promise<CustomerOption[]> {
  const response = await fetch(`/api/customers/lookup?${new URLSearchParams({ q })}`);
  if (!response.ok) throw new Error(`lookup failed: ${response.status}`);
  return ((await response.json()) as { customers: CustomerOption[] }).customers;
}

type OwnerPickerProps = {
  id: string;
  value: CustomerOption | null;
  onChange: (customer: CustomerOption | null) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
};

/** Search-as-you-type customer picker (name, phone or address). */
export function OwnerPicker({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  describedBy,
}: OwnerPickerProps) {
  const t = useTranslations("vehicles.owner");
  const [input, setInput] = useState(value?.full_name ?? "");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setQuery(input.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const enabled = query.length >= 2 && query !== value?.full_name;
  const { data, isFetching, isError } = useQuery({
    queryKey: ["customer-lookup", query],
    queryFn: () => lookupCustomers(query),
    enabled,
    staleTime: 10_000,
  });
  const items = enabled ? (data ?? []) : value ? [value] : [];

  const emptyMessage =
    input.trim().length < 2
      ? t("typeMore")
      : isError
        ? t("lookupFailed")
        : isFetching || !data
          ? t("searching")
          : t("noMatches");

  return (
    <Combobox<CustomerOption>
      items={items}
      filter={null}
      value={value}
      onValueChange={(customer) => onChange(customer)}
      inputValue={input}
      onInputValueChange={setInput}
      itemToStringLabel={(customer) => customer.full_name}
      isItemEqualToValue={(a, b) => a.id === b.id}
    >
      <ComboboxInput
        id={id}
        placeholder={t("searchPlaceholder")}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onBlur={onBlur}
        autoComplete="off"
        className="w-full"
      />
      <ComboboxContent>
        <ComboboxEmpty>{emptyMessage}</ComboboxEmpty>
        <ComboboxList>
          {(customer: CustomerOption) => (
            <ComboboxItem key={customer.id} value={customer}>
              <span className="grid">
                <span>{customer.full_name}</span>
                <span className="text-sm text-muted-foreground">{customer.phone_1}</span>
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
