"use client";

import { useTranslations } from "next-intl";
import { useWatch, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { TextareaField, TextField } from "@/components/form/fields";
import { DuplicatePhoneWarning } from "./duplicate-phone-warning";

type CustomerFieldsProps<T extends FieldValues, TOut extends FieldValues> = {
  control: Control<T, unknown, TOut>;
  /** Field name prefix when nested in another form, e.g. "owner.customer." */
  prefix?: string;
  /** The customer being edited (not warned about its own phone). */
  customerId?: string;
  /** Short version (no tax / note fields) for the inline "new owner" section. */
  compact?: boolean;
};

/** The customer form fields, reused by the customer form and the "new owner" part of the vehicle form. */
export function CustomerFields<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  prefix = "",
  customerId,
  compact = false,
}: CustomerFieldsProps<T, TOut>) {
  const t = useTranslations("customers");
  const name = (field: string) => `${prefix}${field}` as FieldPath<T>;
  const phone1 = useWatch({ control, name: name("phone_1") }) as string | undefined;
  const phone2 = useWatch({ control, name: name("phone_2") }) as string | undefined;

  return (
    <div className="grid gap-5">
      <TextField
        control={control}
        name={name("full_name")}
        label={t("fields.fullName")}
        required
        autoComplete="off"
        maxLength={200}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <div className="grid gap-2">
          <TextField
            control={control}
            name={name("phone_1")}
            label={t("fields.phone1")}
            required
            type="tel"
            inputMode="tel"
            autoComplete="off"
            maxLength={30}
          />
          <DuplicatePhoneWarning phone={phone1 ?? ""} excludeId={customerId} />
        </div>
        <div className="grid gap-2">
          <TextField
            control={control}
            name={name("phone_2")}
            label={t("fields.phone2")}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            maxLength={30}
          />
          <DuplicatePhoneWarning phone={phone2 ?? ""} excludeId={customerId} />
        </div>
      </div>
      <TextareaField
        control={control}
        name={name("address")}
        label={t("fields.address")}
        rows={2}
        maxLength={1000}
      />
      {!compact && (
        <>
          <fieldset className="grid gap-4 rounded-lg border p-4">
            <legend className="px-1 font-medium">{t("sections.taxInvoice")}</legend>
            <div className="grid gap-5 md:grid-cols-2">
              <TextField
                control={control}
                name={name("tax_id")}
                label={t("fields.taxId")}
                description={t("hints.taxId")}
                inputMode="numeric"
                autoComplete="off"
                maxLength={20}
              />
              <TextField
                control={control}
                name={name("tax_branch")}
                label={t("fields.taxBranch")}
                description={t("hints.taxBranch")}
                autoComplete="off"
                maxLength={100}
              />
            </div>
          </fieldset>
          <TextareaField
            control={control}
            name={name("note")}
            label={t("fields.note")}
            rows={3}
            maxLength={2000}
          />
        </>
      )}
    </div>
  );
}
