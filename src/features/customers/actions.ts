"use server";

import { refresh } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/lib/auth/session";
import { mapDbError } from "@/lib/db-errors";
import { isUuid } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom } from "@/lib/validation";
import { customerSchema } from "./schema";

function dbFailure(context: string, error: { code?: string; message?: string }) {
  const mapped = mapDbError(error);
  if (mapped.error === "unknown") console.error(context, error.code, error.message);
  return fail(mapped.error, mapped.fieldErrors);
}

export async function createCustomer(input: unknown): Promise<ActionResult<{ id: string }>> {
  if (!(await getCurrentUser())) return fail("session");
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .insert(parsed.data)
    .select("id")
    .single();
  if (error) return dbFailure("createCustomer", error);
  refresh();
  return ok({ id: data.id });
}

export async function updateCustomer(id: string, input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  if (!isUuid(id)) return fail("notFound");
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .update(parsed.data)
    .eq("id", id)
    .is("deleted_at", null)
    .select("id");
  if (error) return dbFailure("updateCustomer", error);
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}

/** Soft delete: the customer disappears from lists; past jobs and bills keep their name. */
export async function deleteCustomer(id: string): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  if (!isUuid(id)) return fail("notFound");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null)
    .select("id");
  if (error) return dbFailure("deleteCustomer", error);
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}
