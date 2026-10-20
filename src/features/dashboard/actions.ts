"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getCurrentUser } from "@/lib/auth/session";
import { mapDbError } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";

const contactedSchema = z.object({ job_id: z.string().uuid(), contacted: z.boolean() });

/** "Mark as contacted" on a service reminder (or undo it). */
export async function setReminderContacted(input: unknown): Promise<ActionResult> {
  if (!(await getCurrentUser())) return fail("session");
  const parsed = contactedSchema.safeParse(input);
  if (!parsed.success) return fail("invalid");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("jobs")
    .update({ reminder_status: parsed.data.contacted ? "notified" : "pending" })
    .eq("id", parsed.data.job_id)
    .is("deleted_at", null)
    .in("reminder_status", ["pending", "notified"])
    .select("id");
  if (error) {
    const mapped = mapDbError(error);
    if (mapped.error === "unknown")
      console.error("setReminderContacted", error.code, error.message);
    return fail(mapped.error);
  }
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}
