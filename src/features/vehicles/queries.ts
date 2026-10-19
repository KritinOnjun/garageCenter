import "server-only";
import { pageRange } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";

// updated_at is selected because ordering an RPC result needs the column in the select.
const LIST_COLUMNS = `id, brand, model, year, color, plate_type, plate_number, plate_province, updated_at,
  vehicle_last_visit_at, vehicle_last_mileage, customers(id, full_name)`;

/** Vehicles for the list page, most recently changed first. RLS applies. */
export async function listVehicles(q: string, page: number) {
  const supabase = await createClient();
  const { from, to } = pageRange(page);

  const result = q
    ? await supabase
        .rpc("filter_vehicles", { q }, { count: "exact" })
        .select(LIST_COLUMNS)
        .order("updated_at", { ascending: false })
        .range(from, to)
    : await supabase
        .from("vehicles")
        .select(LIST_COLUMNS, { count: "exact" })
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .range(from, to);

  if (result.error?.code === "PGRST103") {
    const { count } = q
      ? await supabase.rpc("filter_vehicles", { q }, { count: "exact", head: true })
      : await supabase
          .from("vehicles")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null);
    return { rows: [], total: count ?? 0 };
  }
  if (result.error) throw result.error;
  return { rows: result.data, total: result.count ?? 0 };
}

export type VehicleListRow = Awaited<ReturnType<typeof listVehicles>>["rows"][number];

/** A vehicle with its owner and full history (every visit, newest first), or null. */
export async function getVehicleDetail(id: string) {
  const supabase = await createClient();
  const [vehicle, jobs, ownerChanges] = await Promise.all([
    supabase
      .from("vehicles")
      .select(
        `id, brand, model, year, color, vin, plate_type, plate_number, plate_province, note,
         created_at, deleted_at, vehicle_last_mileage,
         customers(id, full_name, phone_1, phone_2)`,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("jobs")
      .select(
        `id, job_number, received_at, status, mileage_in, customer_complaint, inspection_report,
         completed_at, delivered_at, next_service_date, next_service_mileage,
         customers(id, full_name),
         job_items(id, type, description, quantity, unit_price, line_total, sort_order),
         invoices(id, invoice_number, total, status, payment_status, paid_amount, issued_at),
         documents(id, doc_type, file_name, mime_type, deleted_at)`,
      )
      .eq("vehicle_id", id)
      .is("deleted_at", null)
      .is("documents.deleted_at", null)
      .order("received_at", { ascending: false })
      .order("sort_order", { referencedTable: "job_items" })
      .order("issued_at", { referencedTable: "invoices", ascending: false }),
    supabase
      .from("vehicle_owner_changes")
      .select(
        `id, changed_at,
         from_customer:customers!vehicle_owner_changes_from_customer_id_fkey(id, full_name),
         to_customer:customers!vehicle_owner_changes_to_customer_id_fkey(id, full_name)`,
      )
      .eq("vehicle_id", id)
      .order("changed_at", { ascending: false }),
  ]);

  if (vehicle.error) throw vehicle.error;
  if (!vehicle.data || vehicle.data.deleted_at) return null;
  if (jobs.error) throw jobs.error;
  if (ownerChanges.error) throw ownerChanges.error;

  return { vehicle: vehicle.data, jobs: jobs.data, ownerChanges: ownerChanges.data };
}

export type VehicleDetail = NonNullable<Awaited<ReturnType<typeof getVehicleDetail>>>;
export type VehicleJob = VehicleDetail["jobs"][number];

/** For the edit form. */
export async function getVehicleForEdit(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehicles")
    .select("id, brand, model, year, color, vin, plate_type, plate_number, plate_province, note")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Picker lists: provinces (Thai, Bangkok first) and brands (English). */
export async function getVehicleReferenceData() {
  const supabase = await createClient();
  const [provinces, brands] = await Promise.all([
    supabase.from("provinces").select("name_th").order("sort_order"),
    supabase.from("vehicle_brands").select("name_en").order("sort_order"),
  ]);
  if (provinces.error) throw provinces.error;
  if (brands.error) throw brands.error;
  return {
    provinces: provinces.data.map((p) => p.name_th),
    brands: brands.data.map((b) => b.name_en),
  };
}

/** A customer to preselect as owner (e.g. "Add vehicle" from a customer page). */
export async function getOwnerOption(customerId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("id, full_name, phone_1")
    .eq("id", customerId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  return data;
}
