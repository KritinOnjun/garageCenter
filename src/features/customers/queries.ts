import "server-only";
import { pageRange } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";

// updated_at is selected because ordering an RPC result needs the column in the select.
const LIST_COLUMNS =
  "id, full_name, phone_1, phone_2, updated_at, vehicle_count, customer_last_visit_at";

/** Customers for the list page, most recently changed first. RLS applies. */
export async function listCustomers(q: string, page: number) {
  const supabase = await createClient();
  const { from, to } = pageRange(page);

  const result = q
    ? await supabase
        .rpc("filter_customers", { q }, { count: "exact" })
        .select(LIST_COLUMNS)
        .order("updated_at", { ascending: false })
        .range(from, to)
    : await supabase
        .from("customers")
        .select(LIST_COLUMNS, { count: "exact" })
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .range(from, to);

  // Asking for a page past the end: report the real total so the page can redirect.
  if (result.error?.code === "PGRST103") {
    const { count } = q
      ? await supabase.rpc("filter_customers", { q }, { count: "exact", head: true })
      : await supabase
          .from("customers")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null);
    return { rows: [], total: count ?? 0 };
  }
  if (result.error) throw result.error;
  return { rows: result.data, total: result.count ?? 0 };
}

export type CustomerListRow = Awaited<ReturnType<typeof listCustomers>>["rows"][number];

const JOB_HISTORY_LIMIT = 50;

/** One customer with their vehicles and latest jobs, or null. */
export async function getCustomerDetail(id: string) {
  const supabase = await createClient();
  const [customer, vehicles, jobs] = await Promise.all([
    supabase
      .from("customers")
      .select(
        "id, full_name, phone_1, phone_2, address, tax_id, tax_branch, note, created_at, deleted_at",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("vehicles")
      .select(
        "id, brand, model, year, color, plate_type, plate_number, plate_province, vehicle_last_visit_at, vehicle_last_mileage",
      )
      .eq("customer_id", id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("jobs")
      .select(
        `id, job_number, received_at, status, customer_complaint,
         vehicles(id, plate_type, plate_number, plate_province, brand, model),
         invoices(invoice_number, total, status, payment_status)`,
        { count: "exact" },
      )
      .eq("customer_id", id)
      .is("deleted_at", null)
      .order("received_at", { ascending: false })
      .limit(JOB_HISTORY_LIMIT),
  ]);

  if (customer.error) throw customer.error;
  if (!customer.data || customer.data.deleted_at) return null;
  if (vehicles.error) throw vehicles.error;
  if (jobs.error) throw jobs.error;

  return {
    customer: customer.data,
    vehicles: vehicles.data,
    jobs: jobs.data,
    jobTotal: jobs.count ?? jobs.data.length,
  };
}

export type CustomerDetail = NonNullable<Awaited<ReturnType<typeof getCustomerDetail>>>;

/** For the edit form. */
export async function getCustomerForEdit(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("id, full_name, phone_1, phone_2, address, tax_id, tax_branch, note")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data;
}
