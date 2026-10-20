"use server";

import { refresh } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/lib/auth/session";
import { mapDbError } from "@/lib/db-errors";
import { isUuid } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import { fieldErrorsFrom } from "@/lib/validation";
import { dateToTimestamp, paymentSchema, recordBillSchema, voidBillSchema } from "./schema";

function dbFailure(context: string, error: { code?: string; message?: string }) {
  const mapped = mapDbError(error);
  if (mapped.error === "unknown") console.error(context, error.code, error.message);
  return fail(mapped.error, mapped.fieldErrors);
}

/** Records the handwritten bill (amount as written); optionally the full payment at once. */
export async function recordBill(
  input: unknown,
): Promise<ActionResult<{ id: string; invoice_number: string }>> {
  if (!(await getCurrentUser())) return fail("session");
  const parsed = recordBillSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));
  const { job_id, total, paper_number, issued_on, note, paid_now, method } = parsed.data;

  // Optional arguments are left out (not sent as null) so the database defaults apply.
  const args: Database["public"]["Functions"]["record_bill"]["Args"] = {
    p_job_id: job_id,
    p_total: Number(total),
  };
  if (paper_number) args.p_paper_number = paper_number;
  if (issued_on) args.p_issued_on = issued_on;
  if (note) args.p_note = note;

  const supabase = await createClient();
  const { data: bill, error } = await supabase
    .rpc("record_bill", args)
    // A function returning ONE row: no .single() (it would type the result as never).
    .select("id, invoice_number, total, issued_at");
  if (error) return dbFailure("recordBill", error);

  if (paid_now && Number(total) > 0) {
    const { error: paymentError } = await supabase
      .from("payments")
      .insert({ invoice_id: bill.id, amount: Number(total), method, paid_at: bill.issued_at });
    if (paymentError) {
      // The bill is saved; the payment can be added again from the bill panel.
      refresh();
      return dbFailure("recordBill payment", paymentError);
    }
  }
  refresh();
  return ok({ id: bill.id, invoice_number: bill.invoice_number });
}

export async function addPayment(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));
  const { invoice_id, amount, method, paid_on, note } = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("payments").insert({
    invoice_id,
    amount: Number(amount),
    method,
    paid_at: dateToTimestamp(paid_on),
    note,
  });
  if (error) return dbFailure("addPayment", error);
  refresh();
  return ok(null);
}

/** Owner only (RLS): removes a payment recorded by mistake. */
export async function deletePayment(paymentId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("session");
  if (user.role !== "owner") return fail("notAllowed");
  if (!isUuid(paymentId)) return fail("notFound");

  const supabase = await createClient();
  const { data, error } = await supabase.from("payments").delete().eq("id", paymentId).select("id");
  if (error) return dbFailure("deletePayment", error);
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}

/** Owner only (checked again by the database): voids the bill so a corrected one can be recorded. */
export async function voidBill(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("session");
  if (user.role !== "owner") return fail("notAllowed");
  const parsed = voidBillSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.rpc("void_invoice", {
    p_invoice_id: parsed.data.invoice_id,
    p_reason: parsed.data.reason,
  });
  if (error) return dbFailure("voidBill", error);
  refresh();
  return ok(null);
}
