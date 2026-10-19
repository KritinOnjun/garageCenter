"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import type { CustomerOption } from "@/app/api/customers/lookup/route";
import { applyFieldErrors, RequiredMark } from "@/components/form/fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { CustomerFields } from "@/features/customers/components/customer-fields";
import { emptyCustomer } from "@/features/customers/schema";
import { Link, useRouter } from "@/i18n/navigation";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { useValidationMessage } from "@/lib/use-validation-message";
import { cn } from "@/lib/utils";
import { createVehicle, updateVehicle } from "../actions";
import {
  emptyVehicle,
  newVehicleSchema,
  vehicleSchema,
  type NewVehicleInput,
  type NewVehicleValues,
  type VehicleInput,
  type VehicleValues,
} from "../schema";
import { OwnerPicker } from "./owner-picker";
import { VehicleFields } from "./vehicle-fields";

type ReferenceData = { provinces: string[]; brands: string[] };

const SECTION = "grid gap-5 rounded-xl bg-white p-6 ring-1 ring-slate-200";

/** New vehicle + its owner (existing customer, or a new one created in the same transaction). */
type NewVehicleFormProps = ReferenceData & {
  initialOwner?: CustomerOption;
  /** Embedded use (intake): called with the new vehicle's id instead of opening its page. */
  onCreated?: (vehicleId: string) => void;
  onCancel?: () => void;
};

export function NewVehicleForm({
  provinces,
  brands,
  initialOwner,
  onCreated,
  onCancel,
}: NewVehicleFormProps) {
  const t = useTranslations();
  const errorMessage = useActionErrorMessage();
  const validationMessage = useValidationMessage();
  const router = useRouter();
  const ownerFieldId = useId();
  const [isPending, startTransition] = useTransition();
  const [owner, setOwner] = useState<CustomerOption | null>(initialOwner ?? null);

  const defaults: NewVehicleInput = {
    vehicle: emptyVehicle,
    owner: { mode: "existing", customer_id: initialOwner?.id ?? "" },
  };
  const form = useForm<NewVehicleInput, unknown, NewVehicleValues>({
    resolver: zodResolver(newVehicleSchema),
    defaultValues: defaults,
  });
  const mode = useWatch({ control: form.control, name: "owner.mode" });

  function switchMode(next: "existing" | "new") {
    if (next === mode) return;
    form.clearErrors("owner");
    form.setValue(
      "owner",
      next === "existing"
        ? { mode: "existing", customer_id: owner?.id ?? "" }
        : { mode: "new", customer: emptyCustomer },
    );
  }

  // Validated in the browser first; the server re-validates the same raw input
  // (not the transformed output, which its schema would reject).
  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result = await createVehicle(values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid") {
          toast.error(
            errorMessage(result.error, { customerDeleted: t("vehicles.errors.customerDeleted") }),
          );
        }
        return;
      }
      toast.success(t("vehicles.created"));
      form.reset(defaults);
      setOwner(initialOwner ?? null);
      if (onCreated) onCreated(result.data.id);
      else router.push(`/vehicles/${result.data.id}`);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-4xl gap-6">
      <section className={SECTION}>
        <fieldset className="grid gap-4">
          <legend className="mb-3 text-lg font-semibold">{t("vehicles.fields.owner")}</legend>
          <div
            className="flex flex-wrap gap-2"
            role="radiogroup"
            aria-label={t("vehicles.fields.owner")}
          >
            {(["existing", "new"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={mode === option}
                onClick={() => switchMode(option)}
                className={cn(
                  "min-h-11 rounded-lg px-4 py-2 ring-1 ring-input outline-none focus-visible:ring-3 focus-visible:ring-ring",
                  mode === option
                    ? "bg-brand-500 font-medium text-slate-900 ring-brand-600"
                    : "bg-background hover:bg-brand-50",
                )}
              >
                {t(`vehicles.owner.${option}`)}
              </button>
            ))}
          </div>
          {mode === "existing" ? (
            <Controller
              control={form.control}
              name="owner.customer_id"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid} className="max-w-xl">
                  <FieldLabel htmlFor={ownerFieldId}>
                    {t("vehicles.fields.owner")}
                    <RequiredMark />
                  </FieldLabel>
                  <OwnerPicker
                    id={ownerFieldId}
                    value={owner}
                    onChange={(customer) => {
                      setOwner(customer);
                      field.onChange(customer?.id ?? "");
                    }}
                    onBlur={field.onBlur}
                    invalid={fieldState.invalid}
                  />
                  <FieldError>{validationMessage(fieldState.error?.message)}</FieldError>
                </Field>
              )}
            />
          ) : (
            <div className="grid gap-3">
              <p className="font-medium">{t("vehicles.owner.newSection")}</p>
              <CustomerFields control={form.control} prefix="owner.customer." compact />
            </div>
          )}
        </fieldset>
      </section>

      <section className={SECTION}>
        <h2 className="text-lg font-semibold">{t("vehicles.detail.info")}</h2>
        <VehicleFields
          control={form.control}
          prefix="vehicle."
          provinces={provinces}
          brands={brands}
        />
      </section>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? t("common.saving") : t("common.save")}
        </Button>
        {onCancel ? (
          <Button type="button" variant="outline" size="lg" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
        ) : (
          <Link
            href={initialOwner ? `/customers/${initialOwner.id}` : "/vehicles"}
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            {t("common.cancel")}
          </Link>
        )}
      </div>
    </form>
  );
}

/** Edit a vehicle's own details (the owner changes through "Transfer owner"). */
export function EditVehicleForm({
  vehicleId,
  defaultValues,
  provinces,
  brands,
}: ReferenceData & { vehicleId: string; defaultValues: VehicleInput }) {
  const t = useTranslations();
  const errorMessage = useActionErrorMessage();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm<VehicleInput, unknown, VehicleValues>({
    resolver: zodResolver(vehicleSchema),
    defaultValues,
  });

  // Validated in the browser first; the server re-validates the same raw input
  // (not the transformed output, which its schema would reject).
  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result = await updateVehicle(vehicleId, values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid") toast.error(errorMessage(result.error));
        return;
      }
      toast.success(t("vehicles.updated"));
      form.reset(form.getValues());
      router.push(`/vehicles/${vehicleId}`);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-4xl gap-6">
      <section className={SECTION}>
        <VehicleFields control={form.control} provinces={provinces} brands={brands} />
      </section>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? t("common.saving") : t("common.save")}
        </Button>
        <Link
          href={`/vehicles/${vehicleId}`}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          {t("common.cancel")}
        </Link>
      </div>
    </form>
  );
}
