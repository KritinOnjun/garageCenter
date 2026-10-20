"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BanIcon, CheckCircle2Icon, Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import {
  Controller,
  useForm,
  useWatch,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";
import { toast } from "sonner";
import { PaymentBadge } from "@/components/display/status-badges";
import { applyFieldErrors, TextareaField, TextField } from "@/components/form/fields";
import { FileDropzone } from "@/components/form/file-dropzone";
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
import { Field, FieldLabel } from "@/components/ui/field";
import { UploadList } from "@/features/jobs/components/upload-list";
import type { JobBill } from "@/features/jobs/queries";
import { hundredthsToDecimal } from "@/features/jobs/totals";
import { useUploadQueue } from "@/features/jobs/use-upload-queue";
import type { AppLocale } from "@/i18n/routing";
import { bangkokIsoDate, formatDate } from "@/lib/format/date";
import { formatMoney, formatSatang, toSatang } from "@/lib/format/money";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { addPayment, deletePayment, recordBill, voidBill } from "../actions";
import {
  PAYMENT_METHODS,
  paymentSchema,
  recordBillSchema,
  type PaymentInput,
  type PaymentValues,
  type RecordBillInput,
  type RecordBillValues,
} from "../schema";

type BillPanelProps = {
  jobId: string;
  vehicleId: string;
  jobCancelled: boolean;
  /** Sum of the repair items in satang: the starting value for the bill total. */
  itemsTotalSatang: number;
  bills: JobBill[];
  isOwner: boolean;
};

/** The job's handwritten bill: record it, take payments, void it (owner). */
export function BillPanel({
  jobId,
  vehicleId,
  jobCancelled,
  itemsTotalSatang,
  bills,
  isOwner,
}: BillPanelProps) {
  const t = useTranslations("bills");
  const locale = useLocale() as AppLocale;
  const live = bills.find((bill) => bill.status === "issued");
  const voided = bills.filter((bill) => bill.status === "void");

  return (
    <div className="grid gap-6">
      {live ? (
        <LiveBill bill={live} isOwner={isOwner} />
      ) : jobCancelled ? (
        <p className="text-muted-foreground">{t("record.cancelledJob")}</p>
      ) : (
        // Re-mount when the repair items change, so the total starts from the latest sum.
        <RecordBillForm
          key={itemsTotalSatang}
          jobId={jobId}
          vehicleId={vehicleId}
          itemsTotalSatang={itemsTotalSatang}
        />
      )}
      {voided.length > 0 && (
        <section className="grid gap-2">
          <h3 className="font-semibold text-muted-foreground">{t("detail.voidedBills")}</h3>
          <ul className="grid gap-1 text-muted-foreground">
            {voided.map((bill) => (
              <li key={bill.id} className="flex flex-wrap items-center gap-x-3">
                <span className="font-mono line-through">{bill.invoice_number}</span>
                {bill.paper_number && <span>{t("paperShort", { number: bill.paper_number })}</span>}
                <span className="tabular-nums line-through">{formatMoney(bill.total, locale)}</span>
                <span>
                  {t("detail.voided", {
                    date: bill.voided_at ? formatDate(bill.voided_at, locale) : "—",
                    reason: bill.void_reason ?? "—",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function MethodSelect<T extends FieldValues, TOut extends FieldValues>({
  control,
  name,
  label,
}: {
  control: Control<T, unknown, TOut>;
  name: FieldPath<T>;
  label: string;
}) {
  const t = useTranslations("bills.methods");
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Field>
          <FieldLabel htmlFor={id}>{label}</FieldLabel>
          <select
            {...field}
            id={id}
            className="h-10 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {t(method)}
              </option>
            ))}
          </select>
        </Field>
      )}
    />
  );
}

function RecordBillForm({
  jobId,
  vehicleId,
  itemsTotalSatang,
}: {
  jobId: string;
  vehicleId: string;
  itemsTotalSatang: number;
}) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const errorMessage = useActionErrorMessage();
  const paidNowId = useId();
  const [isPending, startTransition] = useTransition();
  const queue = useUploadQueue();
  const defaults: RecordBillInput = {
    job_id: jobId,
    total: hundredthsToDecimal(itemsTotalSatang),
    paper_number: "",
    issued_on: bangkokIsoDate(),
    note: "",
    paid_now: false,
    method: "cash",
  };
  const form = useForm<RecordBillInput, unknown, RecordBillValues>({
    resolver: zodResolver(recordBillSchema),
    defaultValues: defaults,
  });
  const paidNow = useWatch({ control: form.control, name: "paid_now" });

  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result = await recordBill(values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid") {
          toast.error(
            errorMessage(result.error, {
              alreadyBilled: t("bills.errors.alreadyBilled"),
              jobCancelled: t("bills.errors.jobCancelled"),
            }),
          );
        }
        return;
      }
      const { failed } = await queue.uploadAll({ vehicleId, jobId, docType: "invoice_scan" });
      toast.success(t("bills.record.saved", { number: result.data.invoice_number }));
      if (failed > 0) toast.warning(t("jobs.intake.uploadsFailed", { count: failed }));
      queue.clear();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <p className="text-muted-foreground">{t("bills.record.intro")}</p>
      <div className="grid gap-5 md:grid-cols-3">
        <TextField
          control={form.control}
          name="total"
          label={t("bills.record.total")}
          description={t("bills.record.totalHint", {
            amount: formatSatang(itemsTotalSatang, locale),
          })}
          required
          inputMode="decimal"
          autoComplete="off"
          maxLength={16}
        />
        <TextField
          control={form.control}
          name="paper_number"
          label={t("bills.record.paperNumber")}
          description={t("bills.record.paperNumberHint")}
          autoComplete="off"
          maxLength={50}
        />
        <TextField
          control={form.control}
          name="issued_on"
          label={t("bills.record.issuedOn")}
          type="date"
          max={bangkokIsoDate()}
        />
      </div>
      <TextareaField
        control={form.control}
        name="note"
        label={t("bills.record.note")}
        rows={2}
        maxLength={1000}
      />
      <div className="flex flex-wrap items-end gap-5">
        <Controller
          control={form.control}
          name="paid_now"
          render={({ field }) => (
            <label htmlFor={paidNowId} className="flex min-h-10 cursor-pointer items-center gap-3">
              <input
                id={paidNowId}
                type="checkbox"
                checked={field.value}
                onChange={(event) => field.onChange(event.target.checked)}
                onBlur={field.onBlur}
                className="size-5 accent-brand-700"
              />
              {t("bills.record.paidNow")}
            </label>
          )}
        />
        {paidNow && (
          <MethodSelect control={form.control} name="method" label={t("bills.record.method")} />
        )}
      </div>
      <div className="grid gap-3">
        <p className="font-medium">{t("bills.record.scan")}</p>
        <FileDropzone onFiles={queue.add} disabled={isPending} />
        <UploadList items={queue.items} onRemove={isPending ? undefined : queue.remove} />
      </div>
      <div>
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? t("common.saving") : t("bills.record.submit")}
        </Button>
      </div>
    </form>
  );
}

function LiveBill({ bill, isOwner }: { bill: JobBill; isOwner: boolean }) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const balance = toSatang(bill.total) - toSatang(bill.paid_amount);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
          <dt className="text-muted-foreground">{t("bills.detail.number")}</dt>
          <dd className="font-mono">{bill.invoice_number}</dd>
          {bill.paper_number && (
            <>
              <dt className="text-muted-foreground">{t("bills.detail.paperNumber")}</dt>
              <dd className="font-medium">{bill.paper_number}</dd>
            </>
          )}
          <dt className="text-muted-foreground">{t("bills.detail.date")}</dt>
          <dd>{formatDate(bill.issued_at, locale)}</dd>
          {bill.note && (
            <>
              <dt className="text-muted-foreground">{t("bills.detail.note")}</dt>
              <dd className="whitespace-pre-line">{bill.note}</dd>
            </>
          )}
        </dl>
        <dl className="grid min-w-64 grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-right">
          <dt className="text-left text-muted-foreground">{t("bills.detail.total")}</dt>
          <dd className="text-xl font-semibold tabular-nums">{formatMoney(bill.total, locale)}</dd>
          <dt className="text-left text-muted-foreground">{t("bills.detail.paid")}</dt>
          <dd className="tabular-nums">{formatMoney(bill.paid_amount, locale)}</dd>
          <dt className="border-t pt-1 text-left font-medium">{t("bills.detail.balance")}</dt>
          <dd className="border-t pt-1 font-semibold tabular-nums">
            {formatSatang(balance, locale)}
          </dd>
          <dd className="col-span-2 mt-1">
            <PaymentBadge status={bill.payment_status} />
          </dd>
        </dl>
      </div>

      <Payments bill={bill} isOwner={isOwner} balance={balance} />

      {isOwner && <VoidBillButton invoiceId={bill.id} number={bill.invoice_number} />}
    </div>
  );
}

function Payments({
  bill,
  isOwner,
  balance,
}: {
  bill: JobBill;
  isOwner: boolean;
  balance: number;
}) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const errorMessage = useActionErrorMessage();
  const [toDelete, setToDelete] = useState<JobBill["payments"][number] | null>(null);
  const [isDeleting, startDelete] = useTransition();

  function confirmDelete() {
    if (!toDelete) return;
    startDelete(async () => {
      const result = await deletePayment(toDelete.id);
      if (!result.ok) toast.error(errorMessage(result.error));
      else toast.success(t("bills.payments.deleted"));
      setToDelete(null);
    });
  }

  return (
    <section className="grid gap-3">
      <h3 className="font-semibold">{t("bills.payments.title")}</h3>
      {bill.payments.length === 0 ? (
        <p className="text-muted-foreground">{t("bills.payments.none")}</p>
      ) : (
        <ul className="grid gap-2">
          {bill.payments.map((payment) => (
            <li
              key={payment.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-3 py-2 ring-1 ring-slate-200"
            >
              <span className="tabular-nums">{formatDate(payment.paid_at, locale)}</span>
              <span>{t(`bills.methods.${payment.method}`)}</span>
              <span className="font-semibold tabular-nums">
                {formatMoney(payment.amount, locale)}
              </span>
              {payment.note && <span className="text-muted-foreground">{payment.note}</span>}
              {payment.recorder?.display_name && (
                <span className="text-muted-foreground">
                  {t("jobs.detail.history.by", { name: payment.recorder.display_name })}
                </span>
              )}
              {isOwner && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="ml-auto text-destructive hover:bg-red-50"
                  onClick={() => setToDelete(payment)}
                >
                  <Trash2Icon aria-hidden />
                  <span className="sr-only">{t("bills.payments.delete")}</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {balance > 0 ? (
        // Re-mount after each payment so the amount starts at the new balance.
        <AddPaymentForm key={balance} invoiceId={bill.id} balance={balance} />
      ) : (
        <p className="flex items-center gap-2 font-medium text-emerald-800">
          <CheckCircle2Icon className="size-5" aria-hidden />
          {t("bills.payments.fullyPaid")}
        </p>
      )}

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("bills.payments.deleteTitle", {
                amount: toDelete ? formatMoney(toDelete.amount, locale) : "",
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("bills.payments.deleteDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{t("common.cancel")}</AlertDialogCancel>
            <Button
              className="bg-destructive text-white hover:bg-red-800"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? t("common.deleting") : t("bills.payments.delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function AddPaymentForm({ invoiceId, balance }: { invoiceId: string; balance: number }) {
  const t = useTranslations();
  const errorMessage = useActionErrorMessage();
  const [isPending, startTransition] = useTransition();
  const defaults: PaymentInput = {
    invoice_id: invoiceId,
    amount: hundredthsToDecimal(balance),
    method: "cash",
    paid_on: bangkokIsoDate(),
    note: "",
  };
  const form = useForm<PaymentInput, unknown, PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: defaults,
  });

  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    startTransition(async () => {
      const result = await addPayment(values);
      if (!result.ok) {
        applyFieldErrors(form.setError, result.fieldErrors);
        if (result.error !== "invalid") {
          toast.error(
            errorMessage(result.error, {
              exceedsBalance: t("bills.payments.exceeds"),
              voided: t("bills.errors.voided"),
            }),
          );
        }
        return;
      }
      toast.success(t("bills.payments.saved"));
    });
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-4 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-200"
    >
      <p className="font-medium">{t("bills.payments.add")}</p>
      <div className="grid gap-4 md:grid-cols-4">
        <TextField
          control={form.control}
          name="amount"
          label={t("bills.payments.amount")}
          required
          inputMode="decimal"
          autoComplete="off"
          maxLength={16}
        />
        <MethodSelect control={form.control} name="method" label={t("bills.payments.method")} />
        <TextField
          control={form.control}
          name="paid_on"
          label={t("bills.payments.paidOn")}
          type="date"
          max={bangkokIsoDate()}
        />
        <TextField
          control={form.control}
          name="note"
          label={t("bills.payments.note")}
          autoComplete="off"
          maxLength={500}
        />
      </div>
      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? t("common.saving") : t("bills.payments.submit")}
        </Button>
      </div>
    </form>
  );
}

function VoidBillButton({ invoiceId, number }: { invoiceId: string; number: string }) {
  const t = useTranslations();
  const errorMessage = useActionErrorMessage();
  const reasonId = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      const result = await voidBill({ invoice_id: invoiceId, reason });
      if (!result.ok) {
        toast.error(errorMessage(result.error));
        return;
      }
      toast.success(t("bills.void.done"));
      setOpen(false);
      setReason("");
    });
  }

  return (
    <>
      <Button variant="destructive" className="w-fit" onClick={() => setOpen(true)}>
        <BanIcon data-icon="inline-start" aria-hidden />
        {t("bills.void.button")}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("bills.void.title", { number })}</AlertDialogTitle>
            <AlertDialogDescription>{t("bills.void.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-2">
            <label htmlFor={reasonId} className="font-medium">
              {t("bills.void.reason")}
            </label>
            <textarea
              id={reasonId}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={2}
              maxLength={500}
              className="rounded-lg border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>{t("common.cancel")}</AlertDialogCancel>
            <Button
              className="bg-destructive text-white hover:bg-red-800"
              onClick={confirm}
              disabled={isPending || reason.trim() === ""}
            >
              {t("bills.void.confirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
