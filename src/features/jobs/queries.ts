import "server-only";
import { pageRange } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { OPEN_STATUSES, type JobStatus } from "./schema";

export const JOB_FILTERS = ["open", "delivered", "cancelled", "all"] as const;
export type JobFilter = (typeof JOB_FILTERS)[number];

export function parseJobFilter(value: string | string[] | undefined): JobFilter {
  const text = Array.isArray(value) ? value[0] : value;
  return (JOB_FILTERS as readonly string[]).includes(text ?? "") ? (text as JobFilter) : "open";
}

function statusesFor(filter: JobFilter): readonly JobStatus[] | null {
  switch (filter) {
    case "open":
      return OPEN_STATUSES;
    case "delivered":
      return ["delivered"];
    case "cancelled":
      return ["cancelled"];
    default:
      return null;
  }
}

// received_at is selected because ordering an RPC result needs the column in the select.
const LIST_COLUMNS = `id, job_number, received_at, status, customer_complaint, job_items_total,
  vehicles(id, plate_type, plate_number, plate_province, brand, model),
  customers(id, full_name)`;

/** Jobs list: newest first, filtered by status group and optional search. RLS applies. */
export async function listJobs(q: string, page: number, filter: JobFilter) {
  const supabase = await createClient();
  const { from, to } = pageRange(page);
  const statuses = statusesFor(filter);

  let query = q
    ? supabase.rpc("filter_jobs", { q }, { count: "exact" }).select(LIST_COLUMNS)
    : supabase.from("jobs").select(LIST_COLUMNS, { count: "exact" }).is("deleted_at", null);
  if (statuses) query = query.in("status", statuses);
  const result = await query.order("received_at", { ascending: false }).range(from, to);

  if (result.error?.code === "PGRST103") {
    let countQuery = q
      ? supabase.rpc("filter_jobs", { q }, { count: "exact", head: true })
      : supabase.from("jobs").select("id", { count: "exact", head: true }).is("deleted_at", null);
    if (statuses) countQuery = countQuery.in("status", statuses);
    const { count } = await countQuery;
    return { rows: [], total: count ?? 0 };
  }
  if (result.error) throw result.error;
  return { rows: result.data, total: result.count ?? 0 };
}

export type JobListRow = Awaited<ReturnType<typeof listJobs>>["rows"][number];

const SIGNED_URL_SECONDS = 60 * 60;

/** Everything the job page shows, or null. Document thumbnails get 1-hour signed URLs. */
export async function getJobDetail(id: string) {
  const supabase = await createClient();
  const [job, items, documents, history, invoices] = await Promise.all([
    supabase
      .from("jobs")
      .select(
        `id, job_number, vehicle_id, received_at, mileage_in, customer_complaint, inspection_report,
         status, completed_at, delivered_at, next_service_date, next_service_mileage, reminder_status,
         deleted_at,
         vehicles(id, plate_type, plate_number, plate_province, brand, model, year, color, vin),
         customers(id, full_name, phone_1, phone_2)`,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("job_items")
      .select("id, type, description, quantity, unit_price, line_total, sort_order")
      .eq("job_id", id)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("documents")
      .select(
        "id, doc_type, storage_path, file_name, mime_type, size_bytes, created_at, uploader:profiles!documents_created_by_fkey(display_name)",
      )
      .eq("job_id", id)
      .is("deleted_at", null)
      .order("created_at"),
    supabase
      .from("job_status_history")
      .select(
        "id, from_status, to_status, changed_at, changer:profiles!job_status_history_changed_by_fkey(display_name)",
      )
      .eq("job_id", id)
      .order("changed_at", { ascending: false }),
    supabase
      .from("invoices")
      .select(
        `id, invoice_number, paper_number, note, status, total, payment_status, paid_amount, issued_at,
         voided_at, void_reason,
         payments(id, amount, method, paid_at, note, recorder:profiles!payments_created_by_fkey(display_name))`,
      )
      .eq("job_id", id)
      .order("issued_at", { ascending: false })
      .order("paid_at", { referencedTable: "payments" }),
  ]);

  for (const result of [job, items, documents, history, invoices]) {
    if (result.error) throw result.error;
  }
  if (!job.data || job.data.deleted_at || !job.data.vehicles) return null;

  // Previous mileage of this vehicle (before this visit) for the "lower than last time" warning.
  const { data: previous, error: previousError } = await supabase
    .from("jobs")
    .select("mileage_in")
    .eq("vehicle_id", job.data.vehicle_id)
    .neq("id", id)
    .neq("status", "cancelled")
    .is("deleted_at", null)
    .lt("received_at", job.data.received_at)
    .order("received_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (previousError) throw previousError;

  const docs = documents.data ?? [];
  const signed =
    docs.length > 0
      ? await supabase.storage.from("job-documents").createSignedUrls(
          docs.map((d) => d.storage_path),
          SIGNED_URL_SECONDS,
        )
      : { data: [], error: null };
  if (signed.error) throw signed.error;
  const urlByPath = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]));

  return {
    job: job.data,
    vehicle: job.data.vehicles,
    customer: job.data.customers,
    items: items.data ?? [],
    documents: docs.map((d) => ({ ...d, url: urlByPath.get(d.storage_path) ?? null })),
    history: history.data ?? [],
    invoices: invoices.data ?? [],
    previousMileage: previous?.mileage_in ?? null,
  };
}

export type JobDetail = NonNullable<Awaited<ReturnType<typeof getJobDetail>>>;
export type JobBill = JobDetail["invoices"][number];
export type JobDocument = JobDetail["documents"][number];
