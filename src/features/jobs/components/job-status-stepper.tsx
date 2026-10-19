"use client";

import { CheckIcon, XCircleIcon } from "lucide-react";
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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { cn } from "@/lib/utils";
import { updateJobStatus } from "../actions";
import type { JobStatus } from "../schema";

const STEPS: JobStatus[] = [
  "received",
  "inspecting",
  "waiting_parts",
  "in_progress",
  "completed",
  "delivered",
];

/** The job's progress as big buttons; click a step to move the job there. Cancelling asks first. */
export function JobStatusStepper({ jobId, status }: { jobId: string; status: JobStatus }) {
  const t = useTranslations();
  const errorMessage = useActionErrorMessage();
  const [isPending, startTransition] = useTransition();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const currentIndex = STEPS.indexOf(status);

  function change(next: JobStatus) {
    if (next === status) return;
    startTransition(async () => {
      const result = await updateJobStatus({ job_id: jobId, status: next });
      if (!result.ok) {
        toast.error(errorMessage(result.error));
        return;
      }
      toast.success(t("jobs.detail.statusChanged", { status: t(`jobStatus.${next}`) }));
      setConfirmCancel(false);
    });
  }

  return (
    <div className="grid gap-3">
      <ol className="grid gap-2 sm:grid-cols-3 xl:grid-cols-6" aria-label={t("jobs.detail.status")}>
        {STEPS.map((step, index) => {
          const current = step === status;
          const done = status !== "cancelled" && index < currentIndex;
          return (
            <li key={step}>
              <button
                type="button"
                onClick={() => change(step)}
                disabled={isPending}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex min-h-12 w-full items-center gap-2 rounded-lg px-3 py-2 text-left ring-1 outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-wait",
                  current
                    ? "bg-brand-500 font-semibold text-slate-900 ring-brand-600"
                    : done
                      ? "bg-brand-50 text-slate-800 ring-brand-200 hover:bg-brand-100"
                      : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50",
                )}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-sm",
                    current
                      ? "bg-slate-900 text-white"
                      : done
                        ? "bg-brand-700 text-white"
                        : "bg-slate-200 text-slate-700",
                  )}
                  aria-hidden
                >
                  {done ? <CheckIcon className="size-4" /> : index + 1}
                </span>
                {t(`jobStatus.${step}`)}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        {status === "cancelled" ? (
          <span className="inline-flex items-center gap-2 font-medium text-slate-700">
            <XCircleIcon className="size-5" aria-hidden />
            {t("jobStatus.cancelled")}
          </span>
        ) : (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setConfirmCancel(true)}
            disabled={isPending}
          >
            {t("jobs.detail.cancel.confirm")}
          </Button>
        )}
      </div>
      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("jobs.detail.cancel.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("jobs.detail.cancel.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>
              {t("jobs.detail.cancel.keep")}
            </AlertDialogCancel>
            <Button
              className="bg-destructive text-white hover:bg-red-800"
              onClick={() => change("cancelled")}
              disabled={isPending}
            >
              {t("jobs.detail.cancel.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
