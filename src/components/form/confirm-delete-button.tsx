"use client";

import { Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import type { ActionResult } from "@/lib/action-result";
import { useActionErrorMessage } from "@/lib/use-action-error";

type ConfirmDeleteButtonProps = {
  action: () => Promise<ActionResult>;
  title: string;
  description: string;
  confirmLabel: string;
  successMessage: string;
  /** Where to go after deleting (the list page). */
  redirectTo: "/customers" | "/vehicles";
  /** Translated text for domain errors returned by the action. */
  errorMessages?: Partial<Record<string, string>>;
};

/** "Delete" with a confirmation dialog, a toast, and a redirect. */
export function ConfirmDeleteButton({
  action,
  title,
  description,
  confirmLabel,
  successMessage,
  redirectTo,
  errorMessages,
}: ConfirmDeleteButtonProps) {
  const t = useTranslations("common");
  const errorMessage = useActionErrorMessage();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(errorMessage(result.error, errorMessages));
        setOpen(false);
        return;
      }
      toast.success(successMessage);
      setOpen(false);
      router.replace(redirectTo);
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        <Trash2Icon data-icon="inline-start" aria-hidden />
        {t("delete")}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{t("cancel")}</AlertDialogCancel>
          <Button
            className="bg-destructive text-white hover:bg-red-800"
            onClick={confirm}
            disabled={isPending}
          >
            {isPending ? t("deleting") : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
