"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { applyFieldErrors, TextareaField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/routing";
import { formatCalendarDate } from "@/lib/format/date";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { updateJobDetails } from "../actions";
import { jobDetailsSchema, type JobDetailsInput, type JobDetailsValues } from "../schema";
import { MileageWarning } from "./mileage-warning";

type JobDetailsFormProps = {
  jobId: string;
  defaultValues: JobDetailsInput;
  previousMileage: number | null;
};

export function JobDetailsForm({ jobId, defaultValues, previousMileage }: JobDetailsFormProps) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const errorMessage = useActionErrorMessage();
  const [isPending, startTransition] = useTransition();
  const form = useForm<JobDetailsInput, unknown, JobDetailsValues>({
    resolver: zodResolver(jobDetailsSchema),
    defaultValues,
  });
  const [mileage, nextServiceDate] = useWatch({
    control: form.control,
    name: ["mileage_in", "next_service_date"],
  });

  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result = await updateJobDetails(jobId, values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid") toast.error(errorMessage(result.error));
        return;
      }
      toast.success(t("jobs.detail.info.saved"));
      form.reset(values);
    });
  });

  let nextServiceText: string | undefined;
  if (nextServiceDate && /^\d{4}-\d{2}-\d{2}$/.test(nextServiceDate)) {
    try {
      nextServiceText = formatCalendarDate(nextServiceDate, locale, "long");
    } catch {
      nextServiceText = undefined;
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <TextareaField
          control={form.control}
          name="customer_complaint"
          label={t("jobs.detail.info.complaint")}
          rows={4}
          maxLength={5000}
        />
        <TextareaField
          control={form.control}
          name="inspection_report"
          label={t("jobs.detail.info.inspection")}
          placeholder={t("jobs.detail.info.inspectionPlaceholder")}
          rows={4}
          maxLength={10000}
        />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <div className="grid gap-2">
          <TextField
            control={form.control}
            name="mileage_in"
            label={t("jobs.detail.info.mileage")}
            required
            inputMode="numeric"
            autoComplete="off"
            maxLength={9}
          />
          <MileageWarning value={mileage} previous={previousMileage} />
        </div>
        <TextField
          control={form.control}
          name="next_service_date"
          label={t("jobs.detail.info.nextServiceDate")}
          type="date"
          description={nextServiceText ?? t("jobs.detail.info.nextServiceHint")}
        />
        <TextField
          control={form.control}
          name="next_service_mileage"
          label={t("jobs.detail.info.nextServiceMileage")}
          inputMode="numeric"
          autoComplete="off"
          maxLength={9}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isPending || !form.formState.isDirty}>
          {isPending ? t("common.saving") : t("common.save")}
        </Button>
        {form.formState.isDirty && (
          <span className="text-amber-800">{t("jobs.items.unsaved")}</span>
        )}
      </div>
    </form>
  );
}
