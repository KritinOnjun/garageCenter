import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { Database } from "@/types/database";

type JobStatus = Database["public"]["Enums"]["job_status"];
type PaymentStatus = Database["public"]["Enums"]["payment_status"];

// Dark text on light tints: every pair is ≥ 7:1.
const JOB_STATUS_STYLE: Record<JobStatus, string> = {
  received: "bg-slate-100 text-slate-900 ring-slate-300",
  inspecting: "bg-amber-100 text-amber-900 ring-amber-300",
  waiting_parts: "bg-orange-100 text-orange-900 ring-orange-300",
  in_progress: "bg-brand-100 text-brand-900 ring-brand-300",
  completed: "bg-emerald-100 text-emerald-900 ring-emerald-300",
  delivered: "bg-green-50 text-green-900 ring-green-200",
  cancelled: "bg-slate-100 text-slate-700 ring-slate-300 line-through",
};

const PAYMENT_STYLE: Record<PaymentStatus | "void", string> = {
  unpaid: "bg-red-100 text-red-900 ring-red-300",
  partial: "bg-amber-100 text-amber-900 ring-amber-300",
  paid: "bg-emerald-100 text-emerald-900 ring-emerald-300",
  void: "bg-slate-100 text-slate-700 ring-slate-300",
};

const BASE =
  "inline-flex items-center rounded-md px-2 py-0.5 text-sm font-medium ring-1 ring-inset whitespace-nowrap";

export function JobStatusBadge({ status, className }: { status: JobStatus; className?: string }) {
  const t = useTranslations("jobStatus");
  return <span className={cn(BASE, JOB_STATUS_STYLE[status], className)}>{t(status)}</span>;
}

export function PaymentBadge({
  status,
  className,
}: {
  status: PaymentStatus | "void";
  className?: string;
}) {
  const t = useTranslations("paymentStatus");
  return <span className={cn(BASE, PAYMENT_STYLE[status], className)}>{t(status)}</span>;
}
