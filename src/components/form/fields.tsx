"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  type UseFormSetError,
} from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useValidationMessage } from "@/lib/use-validation-message";

type BaseProps<T extends FieldValues, TOut extends FieldValues> = {
  control: Control<T, unknown, TOut>;
  name: FieldPath<T>;
  label: string;
  description?: ReactNode;
  required?: boolean;
  className?: string;
};

/** Visible "*" next to required labels; the input's `required` attribute is what screen readers announce. */
export function RequiredMark() {
  return (
    <span className="text-destructive" aria-hidden>
      *
    </span>
  );
}

type TextFieldProps<T extends FieldValues, TOut extends FieldValues> = BaseProps<T, TOut> &
  Omit<ComponentProps<typeof Input>, "name" | "value" | "defaultValue" | "onChange" | "onBlur">;

export function TextField<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  name,
  label,
  description,
  required,
  className,
  ...inputProps
}: TextFieldProps<T, TOut>) {
  const id = useId();
  const validationMessage = useValidationMessage();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={id}>
            {label}
            {required && <RequiredMark />}
          </FieldLabel>
          <Input
            {...inputProps}
            {...field}
            value={(field.value as string | null | undefined) ?? ""}
            id={id}
            required={required}
            aria-invalid={fieldState.invalid}
            aria-describedby={description ? `${id}-description` : undefined}
          />
          {description && (
            <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
          )}
          <FieldError>{validationMessage(fieldState.error?.message)}</FieldError>
        </Field>
      )}
    />
  );
}

type TextareaFieldProps<T extends FieldValues, TOut extends FieldValues> = BaseProps<T, TOut> &
  Omit<ComponentProps<typeof Textarea>, "name" | "value" | "defaultValue" | "onChange" | "onBlur">;

export function TextareaField<T extends FieldValues, TOut extends FieldValues = T>({
  control,
  name,
  label,
  description,
  required,
  className,
  ...textareaProps
}: TextareaFieldProps<T, TOut>) {
  const id = useId();
  const validationMessage = useValidationMessage();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className={className}>
          <FieldLabel htmlFor={id}>
            {label}
            {required && <RequiredMark />}
          </FieldLabel>
          <Textarea
            {...textareaProps}
            {...field}
            value={(field.value as string | null | undefined) ?? ""}
            id={id}
            required={required}
            aria-invalid={fieldState.invalid}
            aria-describedby={description ? `${id}-description` : undefined}
          />
          {description && (
            <FieldDescription id={`${id}-description`}>{description}</FieldDescription>
          )}
          <FieldError>{validationMessage(fieldState.error?.message)}</FieldError>
        </Field>
      )}
    />
  );
}

/** Applies server-side field errors (from an ActionResult) to the form. */
export function applyFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fieldErrors: Record<string, string> | undefined,
) {
  if (!fieldErrors) return;
  let first = true;
  for (const [path, message] of Object.entries(fieldErrors)) {
    setError(path as Parameters<UseFormSetError<T>>[0], { message }, { shouldFocus: first });
    first = false;
  }
}
