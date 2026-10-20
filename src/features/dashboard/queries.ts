import "server-only";
import { OPEN_STATUSES } from "@/features/jobs/schema";
import { createClient } from "@/lib/supabase/server";

/** Today's counts (Bangkok day), cars in the shop by status, unpaid bills. */
export async function getDashboardSummary() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dashboard_summary").single();
  if (error) throw error;
  return {
    receivedToday: data.received_today,
    completedToday: data.completed_today,
    deliveredToday: data.delivered_today,
    inShop: (data.in_shop ?? {}) as Record<string, number>,
    unpaidCount: data.unpaid_count,
    unpaidTotal: data.unpaid_total,
  };
}

/** Every car still in the shop (received … completed, not yet delivered), oldest first. */
export async function getInShopJobs() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(
      `id, job_number, status, received_at, customer_complaint,
       vehicles(id, plate_type, plate_number, plate_province, brand, model),
       customers(id, full_name)`,
    )
    .is("deleted_at", null)
    .in("status", OPEN_STATUSES)
    .order("received_at", { ascending: true })
    .limit(200);
  if (error) throw error;
  // Whole days since check-in (computed here, not while rendering).
  const now = Date.now();
  return data.map((job) => ({
    ...job,
    days_in_shop: Math.floor((now - new Date(job.received_at).getTime()) / DAY_MS),
  }));
}

const DAY_MS = 24 * 60 * 60 * 1000;

export type InShopJob = Awaited<ReturnType<typeof getInShopJobs>>[number];

/** Service reminders due within 14 days or overdue up to 90 days (most overdue first). */
export async function getServiceDue() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("service_due", { p_days_ahead: 14, p_days_overdue: 90 })
    .order("days_until", { ascending: true });
  if (error) throw error;
  return data;
}

export type ServiceDueRow = Awaited<ReturnType<typeof getServiceDue>>[number];
