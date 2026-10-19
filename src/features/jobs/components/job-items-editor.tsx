"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownIcon, ArrowUpIcon, LockIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useTransition } from "react";
import { Controller, useFieldArray, useForm, useWatch, type Control } from "react-hook-form";
import { toast } from "sonner";
import { applyFieldErrors } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/routing";
import { formatSatang } from "@/lib/format/money";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { useValidationMessage } from "@/lib/use-validation-message";
import { cn } from "@/lib/utils";
import { saveJobItems } from "../actions";
import {
  ITEM_TYPES,
  jobItemsSchema,
  type ItemType,
  type JobItemsInput,
  type JobItemsValues,
} from "../schema";
import { lineTotalSatang } from "../totals";

type ItemRow = JobItemsInput["items"][number];

const NEW_ROW: ItemRow = { id: "", type: "part", description: "", quantity: "1", unit_price: "" };

const CELL_INPUT =
  "h-10 w-full rounded-md border border-input bg-background px-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30";

type JobItemsEditorProps = {
  jobId: string;
  items: ItemRow[];
  locked: boolean;
};

/** Editable repair list: add / remove / reorder rows, live totals (satang), one save. */
export function JobItemsEditor({ jobId, items, locked }: JobItemsEditorProps) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const errorMessage = useActionErrorMessage();
  const [isPending, startTransition] = useTransition();
  const form = useForm<JobItemsInput, unknown, JobItemsValues>({
    resolver: zodResolver(jobItemsSchema),
    defaultValues: { items },
  });
  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "items",
    keyName: "key",
  });
  const rows = useWatch({ control: form.control, name: "items" }) ?? [];

  const totals = { part: 0, labor: 0, other: 0 } satisfies Record<ItemType, number>;
  for (const row of rows) totals[row.type] += lineTotalSatang(row.quantity, row.unit_price) ?? 0;
  const grandTotal = totals.part + totals.labor + totals.other;

  function addRow() {
    append(NEW_ROW, { shouldFocus: true, focusName: `items.${fields.length}.description` });
  }

  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result = await saveJobItems(jobId, values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid")
          toast.error(errorMessage(result.error, { locked: t("jobs.items.locked") }));
        return;
      }
      toast.success(t("jobs.items.saved"));
      // Fresh ids for inserted rows arrive with the refreshed page (key below).
    });
  });

  if (locked) {
    return (
      <div className="grid gap-4">
        <p className="flex items-center gap-2 rounded-md bg-slate-100 px-3 py-2 text-slate-800">
          <LockIcon className="size-4" aria-hidden />
          {t("jobs.detail.locked")}
        </p>
        <ReadOnlyItems rows={items} locale={locale} />
        <Totals totals={totals} grandTotal={grandTotal} locale={locale} />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {fields.length === 0 ? (
        <p className="text-muted-foreground">{t("jobs.items.empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] border-separate border-spacing-y-1">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="w-8 font-normal" aria-hidden />
                <th className="w-32 px-1 font-medium">{t("jobs.items.type")}</th>
                <th className="px-1 font-medium">{t("jobs.items.description")}</th>
                <th className="w-24 px-1 font-medium">{t("jobs.items.quantity")}</th>
                <th className="w-32 px-1 font-medium">{t("jobs.items.unitPrice")}</th>
                <th className="w-32 px-1 text-right font-medium">{t("jobs.items.amount")}</th>
                <th className="w-32" aria-hidden />
              </tr>
            </thead>
            <tbody>
              {fields.map((field, index) => (
                <ItemRowFields
                  key={field.key}
                  control={form.control}
                  index={index}
                  count={fields.length}
                  amount={lineTotalSatang(
                    rows[index]?.quantity ?? "",
                    rows[index]?.unit_price ?? "",
                  )}
                  locale={locale}
                  onMove={(to) => move(index, to)}
                  onRemove={() => remove(index)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <Button type="button" variant="outline" onClick={addRow}>
          <PlusIcon data-icon="inline-start" aria-hidden />
          {t("jobs.items.add")}
        </Button>
        <Totals totals={totals} grandTotal={grandTotal} locale={locale} />
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t pt-4">
        <Button type="submit" disabled={isPending || !form.formState.isDirty}>
          {isPending ? t("common.saving") : t("common.save")}
        </Button>
        {form.formState.isDirty && (
          <>
            <span className="text-amber-800">{t("jobs.items.unsaved")}</span>
            <Button
              type="button"
              variant="ghost"
              onClick={() => form.reset({ items })}
              disabled={isPending}
            >
              {t("jobs.items.discard")}
            </Button>
          </>
        )}
      </div>
    </form>
  );
}

function ItemRowFields({
  control,
  index,
  count,
  amount,
  locale,
  onMove,
  onRemove,
}: {
  control: Control<JobItemsInput, unknown, JobItemsValues>;
  index: number;
  count: number;
  amount: number | null;
  locale: AppLocale;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const t = useTranslations();
  const validationMessage = useValidationMessage();
  const rowId = useId();
  const rowLabel = t("jobs.items.rowLabel", { n: index + 1 });

  return (
    <tr className="align-top">
      <td className="pt-2.5 pr-1 text-right text-muted-foreground tabular-nums">{index + 1}</td>
      <td className="px-1">
        <Controller
          control={control}
          name={`items.${index}.type`}
          render={({ field }) => (
            <select
              {...field}
              aria-label={`${rowLabel} · ${t("jobs.items.type")}`}
              className={CELL_INPUT}
            >
              {ITEM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`itemType.${type}`)}
                </option>
              ))}
            </select>
          )}
        />
      </td>
      {(["description", "quantity", "unit_price"] as const).map((name) => (
        <td key={name} className="px-1">
          <Controller
            control={control}
            name={`items.${index}.${name}`}
            render={({ field, fieldState }) => {
              const label = t(
                name === "unit_price" ? "jobs.items.unitPrice" : `jobs.items.${name}`,
              );
              const errorId = `${rowId}-${name}-error`;
              return (
                <>
                  <input
                    {...field}
                    aria-label={`${rowLabel} · ${label}`}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={fieldState.invalid ? errorId : undefined}
                    inputMode={name === "description" ? undefined : "decimal"}
                    autoComplete="off"
                    maxLength={name === "description" ? 500 : 12}
                    className={cn(CELL_INPUT, name !== "description" && "text-right tabular-nums")}
                  />
                  {fieldState.error && (
                    <p id={errorId} className="mt-1 text-sm text-destructive">
                      {validationMessage(fieldState.error.message)}
                    </p>
                  )}
                </>
              );
            }}
          />
        </td>
      ))}
      <td className="px-1 pt-2.5 text-right whitespace-nowrap tabular-nums">
        {amount === null ? "—" : formatSatang(amount, locale)}
      </td>
      <td className="px-1">
        <div className="flex justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onMove(index - 1)}
            disabled={index === 0}
          >
            <ArrowUpIcon aria-hidden />
            <span className="sr-only">{`${rowLabel} · ${t("jobs.items.moveUp")}`}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onMove(index + 1)}
            disabled={index === count - 1}
          >
            <ArrowDownIcon aria-hidden />
            <span className="sr-only">{`${rowLabel} · ${t("jobs.items.moveDown")}`}</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onRemove}
            className="text-destructive hover:bg-red-50"
          >
            <Trash2Icon aria-hidden />
            <span className="sr-only">{`${rowLabel} · ${t("jobs.items.remove")}`}</span>
          </Button>
        </div>
      </td>
    </tr>
  );
}

function ReadOnlyItems({ rows, locale }: { rows: ItemRow[]; locale: AppLocale }) {
  const t = useTranslations();
  return (
    <table className="w-full">
      <thead>
        <tr className="text-left text-muted-foreground">
          <th className="py-1 font-medium">{t("jobs.items.description")}</th>
          <th className="py-1 text-right font-medium">{t("jobs.items.quantity")}</th>
          <th className="py-1 text-right font-medium">{t("jobs.items.unitPrice")}</th>
          <th className="py-1 text-right font-medium">{t("jobs.items.amount")}</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {rows.map((row, index) => (
          <tr key={row.id || index}>
            <td className="py-1.5">
              <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-sm text-slate-700">
                {t(`itemType.${row.type}`)}
              </span>
              {row.description}
            </td>
            <td className="py-1.5 text-right tabular-nums">{row.quantity}</td>
            <td className="py-1.5 text-right tabular-nums">
              {formatSatang(lineTotalSatang("1", row.unit_price) ?? 0, locale)}
            </td>
            <td className="py-1.5 text-right tabular-nums">
              {formatSatang(lineTotalSatang(row.quantity, row.unit_price) ?? 0, locale)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Totals({
  totals,
  grandTotal,
  locale,
}: {
  totals: Record<ItemType, number>;
  grandTotal: number;
  locale: AppLocale;
}) {
  const t = useTranslations("jobs.items");
  return (
    <dl className="grid min-w-64 grid-cols-[1fr_auto] gap-x-6 gap-y-1">
      {ITEM_TYPES.map((type) => (
        <div key={type} className="contents text-muted-foreground">
          <dt>{t(`subtotal.${type}`)}</dt>
          <dd className="text-right tabular-nums">{formatSatang(totals[type], locale)}</dd>
        </div>
      ))}
      <div className="contents text-lg font-semibold">
        <dt className="border-t pt-1">{t("total")}</dt>
        <dd className="border-t pt-1 text-right tabular-nums" aria-live="polite">
          {formatSatang(grandTotal, locale)}
        </dd>
      </div>
    </dl>
  );
}
