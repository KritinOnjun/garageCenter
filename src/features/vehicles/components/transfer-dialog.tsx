"use client";

import { ArrowRightLeftIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import type { CustomerOption } from "@/app/api/customers/lookup/route";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { useValidationMessage } from "@/lib/use-validation-message";
import { vmsg } from "@/lib/validation";
import { transferVehicle } from "../actions";
import { OwnerPicker } from "./owner-picker";

export function TransferDialog({ vehicleId }: { vehicleId: string }) {
  const t = useTranslations();
  const errorMessage = useActionErrorMessage();
  const validationMessage = useValidationMessage();
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [owner, setOwner] = useState<CustomerOption | null>(null);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setOwner(null);
      setError(undefined);
    }
  }

  function confirm() {
    if (!owner) {
      setError(vmsg("chooseOwner"));
      return;
    }
    startTransition(async () => {
      const result = await transferVehicle({ vehicle_id: vehicleId, customer_id: owner.id });
      if (!result.ok) {
        if (result.error === "sameOwner") setError(undefined);
        toast.error(errorMessage(result.error, { sameOwner: t("vehicles.transfer.sameOwner") }));
        return;
      }
      toast.success(t("vehicles.transfer.success"));
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button variant="outline" />}>
        <ArrowRightLeftIcon data-icon="inline-start" aria-hidden />
        {t("vehicles.transfer.button")}
      </DialogTrigger>
      <DialogContent closeLabel={t("common.close")} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("vehicles.transfer.title")}</DialogTitle>
          <DialogDescription className="text-base">
            {t("vehicles.transfer.description")}
          </DialogDescription>
        </DialogHeader>
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor={fieldId}>{t("vehicles.transfer.newOwner")}</FieldLabel>
          <OwnerPicker
            id={fieldId}
            value={owner}
            onChange={(customer) => {
              setOwner(customer);
              setError(undefined);
            }}
            invalid={Boolean(error)}
          />
          <FieldError>{validationMessage(error)}</FieldError>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
            {t("common.cancel")}
          </Button>
          <Button onClick={confirm} disabled={isPending}>
            {isPending ? t("common.saving") : t("vehicles.transfer.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
