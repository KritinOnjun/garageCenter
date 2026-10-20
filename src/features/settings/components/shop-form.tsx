"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { applyFieldErrors, TextareaField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { updateShop } from "../actions";
import { shopSchema, type ShopInput, type ShopValues } from "../schema";

export function ShopForm({ defaultValues }: { defaultValues: ShopInput }) {
  const t = useTranslations();
  const errorMessage = useActionErrorMessage();
  const [isPending, startTransition] = useTransition();
  const form = useForm<ShopInput, unknown, ShopValues>({
    resolver: zodResolver(shopSchema),
    defaultValues,
  });

  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result = await updateShop(values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid") toast.error(errorMessage(result.error));
        return;
      }
      toast.success(t("settings.shop.saved"));
      form.reset(values);
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <div className="grid gap-5 md:grid-cols-2">
        <TextField
          control={form.control}
          name="shop_name"
          label={t("settings.shop.name")}
          required
          maxLength={200}
          autoComplete="organization"
        />
        <TextField
          control={form.control}
          name="shop_name_en"
          label={t("settings.shop.nameEn")}
          maxLength={200}
          lang="en"
        />
      </div>
      <TextareaField
        control={form.control}
        name="address"
        label={t("settings.shop.address")}
        rows={2}
        maxLength={1000}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <TextField
          control={form.control}
          name="phone"
          label={t("settings.shop.phone")}
          type="tel"
          maxLength={100}
        />
        <TextField
          control={form.control}
          name="tax_id"
          label={t("settings.shop.taxId")}
          inputMode="numeric"
          maxLength={20}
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
