"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import {
  Controller,
  useWatch,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { RequiredMark, TextareaField, TextField } from "@/components/form/fields";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { useValidationMessage } from "@/lib/use-validation-message";
import { cn } from "@/lib/utils";
import { parseVehicleYear } from "@/lib/validators";
import { PLATE_TYPES } from "../schema";

type VehicleFieldsProps<T extends FieldValues, TOut extends FieldValues> = {
  control: Control<T, unknown, TOut>;
  /** "vehicle." inside the new-vehicle form, "" in the edit form. */
  prefix?: string;
  provinces: string[];
  brands: string[];
};

export function VehicleFields<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  prefix = "",
  provinces,
  brands,
}: VehicleFieldsProps<T, TOut>) {
  const t = useTranslations("vehicles");
  const name = (field: string) => `${prefix}${field}` as FieldPath<T>;
  const plateType = useWatch({ control, name: name("plate_type") }) as string;
  const yearText = useWatch({ control, name: name("year") }) as string | undefined;
  const parsedYear = parseVehicleYear(yearText ?? "");
  const brandListId = useId();

  return (
    <div className="grid gap-5">
      <PlateTypeField control={control} name={name("plate_type")} />
      {plateType !== "none" && (
        <div className="grid gap-5 md:grid-cols-2">
          <TextField
            control={control}
            name={name("plate_number")}
            label={t("fields.plateNumber")}
            placeholder={t("placeholders.plateNumber")}
            description={plateType === "red" ? t("hints.redPlate") : undefined}
            required
            autoComplete="off"
            maxLength={20}
            lang="th"
          />
          <ProvinceField control={control} name={name("plate_province")} provinces={provinces} />
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        <TextField
          control={control}
          name={name("brand")}
          label={t("fields.brand")}
          placeholder={t("placeholders.brand")}
          required
          list={brandListId}
          autoComplete="off"
          maxLength={60}
        />
        <datalist id={brandListId}>
          {brands.map((brand) => (
            <option key={brand} value={brand} />
          ))}
        </datalist>
        <TextField
          control={control}
          name={name("model")}
          label={t("fields.model")}
          placeholder={t("placeholders.model")}
          required
          autoComplete="off"
          maxLength={100}
        />
        <TextField
          control={control}
          name={name("year")}
          label={t("fields.year")}
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          description={
            parsedYear?.fromBuddhistEra && !Number.isNaN(parsedYear.year)
              ? t("hints.yearConverted", { be: parsedYear.year + 543, ce: parsedYear.year })
              : t("hints.year")
          }
        />
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <TextField
          control={control}
          name={name("color")}
          label={t("fields.color")}
          placeholder={t("placeholders.color")}
          autoComplete="off"
          maxLength={60}
        />
        <TextField
          control={control}
          name={name("vin")}
          label={t("fields.vin")}
          description={t("hints.vin")}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={40}
          className="md:col-span-2"
        />
      </div>
      <TextareaField
        control={control}
        name={name("note")}
        label={t("fields.note")}
        rows={2}
        maxLength={2000}
      />
    </div>
  );
}

function PlateTypeField<T extends FieldValues, TOut extends FieldValues>({
  control,
  name,
}: {
  control: Control<T, unknown, TOut>;
  name: FieldPath<T>;
}) {
  const t = useTranslations();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <fieldset className="grid gap-2">
          <legend className="mb-2 font-medium">{t("vehicles.fields.plateType")}</legend>
          <div className="flex flex-wrap gap-2">
            {PLATE_TYPES.map((type) => (
              <label
                key={type}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-4 py-2 ring-1 ring-input has-focus-visible:ring-3 has-focus-visible:ring-ring",
                  field.value === type
                    ? "bg-brand-500 font-medium text-slate-900 ring-brand-600"
                    : "bg-background hover:bg-brand-50",
                )}
              >
                <input
                  type="radio"
                  name={field.name}
                  value={type}
                  checked={field.value === type}
                  onChange={() => field.onChange(type)}
                  onBlur={field.onBlur}
                  className="sr-only"
                />
                {t(`plateType.${type}`)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    />
  );
}

function ProvinceField<T extends FieldValues, TOut extends FieldValues>({
  control,
  name,
  provinces,
}: {
  control: Control<T, unknown, TOut>;
  name: FieldPath<T>;
  provinces: string[];
}) {
  const t = useTranslations("vehicles");
  const id = useId();
  const validationMessage = useValidationMessage();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={id}>
            {t("fields.plateProvince")}
            <RequiredMark />
          </FieldLabel>
          <Combobox<string>
            items={provinces}
            value={(field.value as string | null) || null}
            onValueChange={(value) => field.onChange(value ?? "")}
            locale="th"
          >
            <ComboboxInput
              id={id}
              placeholder={t("placeholders.province")}
              aria-invalid={fieldState.invalid}
              onBlur={field.onBlur}
              autoComplete="off"
              className="w-full"
              lang="th"
            />
            <ComboboxContent>
              <ComboboxEmpty>{t("noProvince")}</ComboboxEmpty>
              <ComboboxList>
                {(province: string) => (
                  <ComboboxItem key={province} value={province} lang="th">
                    {province}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
          <FieldError>{validationMessage(fieldState.error?.message)}</FieldError>
        </Field>
      )}
    />
  );
}
