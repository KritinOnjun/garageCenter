"use server";

import { refresh } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/lib/auth/session";
import { mapDbError } from "@/lib/db-errors";
import { isUuid } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom } from "@/lib/validation";
import { newVehicleSchema, transferSchema, vehicleSchema } from "./schema";

function dbFailure(context: string, error: { code?: string; message?: string }, fieldPrefix = "") {
  const mapped = mapDbError(error);
  if (mapped.error === "unknown") console.error(context, error.code, error.message);
  const fieldErrors = mapped.fieldErrors
    ? Object.fromEntries(Object.entries(mapped.fieldErrors).map(([k, v]) => [fieldPrefix + k, v]))
    : undefined;
  return fail(mapped.error, fieldErrors);
}

/** New vehicle with an existing or new owner, created in one database transaction. */
export async function createVehicle(input: unknown): Promise<ActionResult<{ id: string }>> {
  if (!(await getCurrentUser())) return fail("session");
  const parsed = newVehicleSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const { vehicle, owner } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_vehicle", {
    p_vehicle: { ...vehicle, customer_id: owner.mode === "existing" ? owner.customer_id : null },
    ...(owner.mode === "new" ? { p_new_customer: owner.customer } : {}),
  });
  if (error) return dbFailure("createVehicle", error, "vehicle.");
  refresh();
  return ok({ id: data });
}

export async function updateVehicle(id: string, input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  if (!isUuid(id)) return fail("notFound");
  const parsed = vehicleSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehicles")
    .update(parsed.data)
    .eq("id", id)
    .is("deleted_at", null)
    .select("id");
  if (error) return dbFailure("updateVehicle", error);
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}

/** Move the vehicle to another customer; the database logs the change. */
export async function transferVehicle(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("vehicles")
    .select("customer_id")
    .eq("id", parsed.data.vehicle_id)
    .is("deleted_at", null)
    .maybeSingle();
  if (readError) return dbFailure("transferVehicle", readError);
  if (!current) return fail("notFound");
  if (current.customer_id === parsed.data.customer_id) return fail("sameOwner");

  const { error } = await supabase
    .from("vehicles")
    .update({ customer_id: parsed.data.customer_id })
    .eq("id", parsed.data.vehicle_id);
  if (error) return dbFailure("transferVehicle", error);
  refresh();
  return ok(null);
}

/** Soft delete: hidden from lists; its jobs and bills stay. */
export async function deleteVehicle(id: string): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  if (!isUuid(id)) return fail("notFound");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehicles")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null)
    .select("id");
  if (error) return dbFailure("deleteVehicle", error);
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}
