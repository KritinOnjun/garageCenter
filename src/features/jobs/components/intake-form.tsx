"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { applyFieldErrors, TextareaField, TextField } from "@/components/form/fields";
import { FileDropzone } from "@/components/form/file-dropzone";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { cn } from "@/lib/utils";
import { createJob } from "../actions";
import { intakeSchema, type IntakeInput, type IntakeValues } from "../schema";
import { useUploadQueue } from "../use-upload-queue";
import type { IntakeVehicle } from "../vehicle-option";
import { IntakeVehiclePicker, VehicleSummary } from "./intake-vehicle-picker";
import { MileageWarning } from "./mileage-warning";
import { UploadList } from "./upload-list";

const EMPTY: IntakeInput = { vehicle_id: "", mileage_in: "", customer_complaint: "" };

const CARD = "grid gap-5 rounded-xl bg-white p-6 ring-1 ring-slate-200";

type IntakeFormProps = {
  provinces: string[];
  brands: string[];
  initialVehicle?: IntakeVehicle;
};

/** The intake flow: 1) choose the car  2) mileage, complaint, scans  3) save → job page. */
export function IntakeForm({ provinces, brands, initialVehicle }: IntakeFormProps) {
  const t = useTranslations();
  const errorMessage = useActionErrorMessage();
  const router = useRouter();
  const [vehicle, setVehicle] = useState<IntakeVehicle | null>(initialVehicle ?? null);
  const [isPending, startTransition] = useTransition();
  const queue = useUploadQueue();

  const form = useForm<IntakeInput, unknown, IntakeValues>({
    resolver: zodResolver(intakeSchema),
    defaultValues: { ...EMPTY, vehicle_id: initialVehicle?.id ?? "" },
  });
  const mileage = useWatch({ control: form.control, name: "mileage_in" });

  function choose(next: IntakeVehicle | null) {
    setVehicle(next);
    form.setValue("vehicle_id", next?.id ?? "", { shouldValidate: false });
    if (next) setTimeout(() => form.setFocus("mileage_in"), 0);
  }

  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result = await createJob(values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid") toast.error(errorMessage(result.error));
        return;
      }
      const job = result.data;
      const { failed } = await queue.uploadAll({
        vehicleId: job.vehicle_id,
        jobId: job.id,
        docType: "intake_form",
      });
      toast.success(t("jobs.intake.created", { number: job.job_number }));
      if (failed > 0) toast.warning(t("jobs.intake.uploadsFailed", { count: failed }));
      // This page stays mounted in the background: start fresh next time.
      form.reset(EMPTY);
      queue.clear();
      setVehicle(null);
      router.push(`/jobs/${job.id}`);
    });
  });

  return (
    <div className="grid max-w-4xl gap-6">
      <section className={CARD} aria-labelledby="intake-step-vehicle">
        <h2 id="intake-step-vehicle" className="text-lg font-semibold">
          {t("jobs.intake.stepVehicle")}
        </h2>
        {vehicle ? (
          <VehicleSummary
            vehicle={vehicle}
            action={
              <Button variant="outline" onClick={() => choose(null)} disabled={isPending}>
                {t("jobs.intake.change")}
              </Button>
            }
          />
        ) : (
          <IntakeVehiclePicker provinces={provinces} brands={brands} onSelect={choose} />
        )}
      </section>

      <form
        onSubmit={onSubmit}
        noValidate
        aria-labelledby="intake-step-details"
        className={cn(CARD, !vehicle && "pointer-events-none opacity-50")}
        inert={!vehicle}
      >
        <h2 id="intake-step-details" className="text-lg font-semibold">
          {t("jobs.intake.stepDetails")}
        </h2>
        <div className="grid gap-2 md:max-w-xs">
          <TextField
            control={form.control}
            name="mileage_in"
            label={t("jobs.intake.fields.mileage")}
            required
            inputMode="numeric"
            autoComplete="off"
            maxLength={9}
            className="text-lg"
          />
          <MileageWarning value={mileage} previous={vehicle?.last_mileage ?? null} />
        </div>
        <TextareaField
          control={form.control}
          name="customer_complaint"
          label={t("jobs.intake.fields.complaint")}
          placeholder={t("jobs.intake.complaintPlaceholder")}
          rows={4}
          maxLength={5000}
        />
        <div className="grid gap-3">
          <p className="font-medium">{t("jobs.intake.fields.scans")}</p>
          <FileDropzone onFiles={queue.add} disabled={isPending} />
          <UploadList items={queue.items} onRemove={isPending ? undefined : queue.remove} />
        </div>
        <div>
          <Button type="submit" size="lg" disabled={isPending || !vehicle}>
            {isPending ? t("common.saving") : t("jobs.intake.submit")}
          </Button>
        </div>
      </form>
    </div>
  );
}
