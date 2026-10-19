"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { applyFieldErrors } from "@/components/form/fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { createCustomer, updateCustomer } from "../actions";
import { customerSchema, emptyCustomer, type CustomerInput, type CustomerValues } from "../schema";
import { CustomerFields } from "./customer-fields";

type CustomerFormProps =
  | { mode: "create"; customerId?: undefined; defaultValues?: undefined }
  | { mode: "edit"; customerId: string; defaultValues: CustomerInput };

export function CustomerForm({ mode, customerId, defaultValues }: CustomerFormProps) {
  const t = useTranslations();
  const errorMessage = useActionErrorMessage();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm<CustomerInput, unknown, CustomerValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: defaultValues ?? emptyCustomer,
  });

  // Validated in the browser first; the server re-validates the same raw input
  // (not the transformed output, which its schema would reject).
  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result =
        mode === "create" ? await createCustomer(values) : await updateCustomer(customerId, values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid") toast.error(errorMessage(result.error));
        return;
      }
      const id = mode === "create" && result.data ? result.data.id : customerId;
      toast.success(t(mode === "create" ? "customers.created" : "customers.updated"));
      // This page stays mounted in the background: start fresh next time.
      form.reset(mode === "create" ? emptyCustomer : form.getValues());
      router.push(`/customers/${id}`);
    });
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid max-w-3xl gap-6 rounded-xl bg-white p-6 ring-1 ring-slate-200"
    >
      <CustomerFields control={form.control} customerId={customerId} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? t("common.saving") : t("common.save")}
        </Button>
        <Link
          href={mode === "create" ? "/customers" : `/customers/${customerId}`}
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          {t("common.cancel")}
        </Link>
      </div>
    </form>
  );
}
