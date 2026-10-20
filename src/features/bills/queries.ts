import "server-only";
import { toSatang } from "@/lib/format/money";
import { pageRange } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";

export const BILL_FILTERS = ["unpaid", "paid", "void", "all"] as const;
export type BillFilter = (typeof BILL_FILTERS)[number];

export function parseBillFilter(value: string | string[] | undefined): BillFilter {
  const text = Array.isArray(value) ? value[0] : value;
  return (BILL_FILTERS as readonly string[]).includes(text ?? "") ? (text as BillFilter) : "unpaid";
}

// issued_at is selected because ordering an RPC result needs the column in the select.
const LIST_COLUMNS = `id, invoice_number, paper_number, issued_at, status, total, paid_amount, payment_status, balance,
  jobs(id, job_number,
    vehicles(id, plate_type, plate_number, plate_province, brand, model),
    customers(id, full_name))`;

/** Bills, newest first. "unpaid" = live bills not fully paid. RLS applies. */
export async function listBills(q: string, page: number, filter: BillFilter) {
  const supabase = await createClient();
  const { from, to } = pageRange(page);

  let query = q
    ? supabase.rpc("filter_invoices", { q }, { count: "exact" }).select(LIST_COLUMNS)
    : supabase.from("invoices").select(LIST_COLUMNS, { count: "exact" });
  if (filter === "unpaid") query = query.eq("status", "issued").neq("payment_status", "paid");
  else if (filter === "paid") query = query.eq("status", "issued").eq("payment_status", "paid");
  else if (filter === "void") query = query.eq("status", "void");

  const result = await query.order("issued_at", { ascending: false }).range(from, to);
  if (result.error?.code === "PGRST103") {
    // Asking for a page past the end: report the real total so the page can redirect.
    let countQuery = q
      ? supabase.rpc("filter_invoices", { q }, { count: "exact", head: true })
      : supabase.from("invoices").select("id", { count: "exact", head: true });
    if (filter === "unpaid")
      countQuery = countQuery.eq("status", "issued").neq("payment_status", "paid");
    else if (filter === "paid")
      countQuery = countQuery.eq("status", "issued").eq("payment_status", "paid");
    else if (filter === "void") countQuery = countQuery.eq("status", "void");
    const { count } = await countQuery;
    return { rows: [], total: count ?? 0 };
  }
  if (result.error) throw result.error;
  return { rows: result.data, total: result.count ?? 0 };
}

export type BillListRow = Awaited<ReturnType<typeof listBills>>["rows"][number];

/** Outstanding total of all live, not fully paid bills (integer satang, no float drift). */
export async function getOutstanding() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invoices")
    .select("total, paid_amount")
    .eq("status", "issued")
    .neq("payment_status", "paid");
  if (error) throw error;
  const satang = data.reduce(
    (sum, bill) => sum + toSatang(bill.total) - toSatang(bill.paid_amount),
    0,
  );
  return { satang, count: data.length };
}
