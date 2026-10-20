"use server";

import { refresh } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/lib/auth/session";
import { mapDbError } from "@/lib/db-errors";
import { isUuid } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom } from "@/lib/validation";
import {
  documentSchema,
  intakeSchema,
  jobDetailsSchema,
  jobItemsSchema,
  jobStatusSchema,
} from "./schema";

function dbFailure(context: string, error: { code?: string; message?: string }) {
  const mapped = mapDbError(error);
  if (mapped.error === "unknown") console.error(context, error.code, error.message);
  return fail(mapped.error, mapped.fieldErrors);
}

/** Check a car in: creates the job (number assigned by the database). */
export async function createJob(
  input: unknown,
): Promise<ActionResult<{ id: string; job_number: string; vehicle_id: string }>> {
  if (!(await getCurrentUser())) return fail("session");
  const parsed = intakeSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("create_job", {
      p_vehicle_id: parsed.data.vehicle_id,
      p_mileage_in: parsed.data.mileage_in,
      ...(parsed.data.customer_complaint
        ? { p_customer_complaint: parsed.data.customer_complaint }
        : {}),
    })
    // A function returning ONE row: no .single() (it would type the result as never).
    .select("id, job_number, vehicle_id");
  if (error) return dbFailure("createJob", error);
  refresh();
  return ok(data);
}

export async function updateJobDetails(jobId: string, input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  if (!isUuid(jobId)) return fail("notFound");
  const parsed = jobDetailsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .update(parsed.data)
    .eq("id", jobId)
    .is("deleted_at", null)
    .select("id");
  if (error) return dbFailure("updateJobDetails", error);
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}

/** Status change; the database sets completed/delivered times and logs the change. */
export async function updateJobStatus(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  const parsed = jobStatusSchema.safeParse(input);
  if (!parsed.success) return fail("invalid");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.job_id)
    .is("deleted_at", null)
    .select("id");
  if (error) return dbFailure("updateJobStatus", error);
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}

/** Replaces the job's repair list (in one database transaction). */
export async function saveJobItems(jobId: string, input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  if (!isUuid(jobId)) return fail("notFound");
  const parsed = jobItemsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_job_items", {
    p_job_id: jobId,
    p_items: parsed.data.items.map(({ id, ...item }) => (id ? { id, ...item } : item)),
  });
  if (error) return dbFailure("saveJobItems", error);
  refresh();
  return ok(null);
}

/** Records a file the browser already uploaded to Storage (the database checks the path belongs to the job). */
export async function addDocument(input: unknown): Promise<ActionResult<{ id: string }>> {
  if (!(await getCurrentUser())) return fail("session");
  const parsed = documentSchema.safeParse(input);
  if (!parsed.success) return fail("invalid");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .insert(parsed.data)
    .select("id")
    .single();
  if (error) return dbFailure("addDocument", error);
  refresh();
  return ok({ id: data.id });
}

/** Soft delete: hidden from the job, kept in the database and in Storage. */
export async function deleteDocument(documentId: string): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  if (!isUuid(documentId)) return fail("notFound");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("documents")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", documentId)
    .is("deleted_at", null)
    .select("id");
  if (error) return dbFailure("deleteDocument", error);
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}
