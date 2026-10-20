"use server";

import { refresh } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import { usernameToEmail } from "@/lib/auth/username";
import { mapDbError } from "@/lib/db-errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, vmsg } from "@/lib/validation";
import {
  createUserSchema,
  setActiveSchema,
  setPasswordSchema,
  shopSchema,
  updateUserSchema,
} from "./schema";

/** A long ban for deactivated users: Auth refuses their sign-ins and token refreshes. */
const DEACTIVATED_BAN = "876000h";

type OwnerCheck = { ok: true; owner: CurrentUser } | { ok: false; error: "session" | "notAllowed" };

/** Every settings action re-checks that the caller is an active owner before using the secret key. */
async function requireOwnerAction(): Promise<OwnerCheck> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "session" };
  if (user.role !== "owner") return { ok: false, error: "notAllowed" };
  return { ok: true, owner: user };
}

function dbFailure(context: string, error: { code?: string; message?: string }) {
  const mapped = mapDbError(error);
  if (mapped.error === "unknown") console.error(context, error.code, error.message);
  return fail(mapped.error, mapped.fieldErrors);
}

export async function updateShop(input: unknown): Promise<ActionResult> {
  const check = await requireOwnerAction();
  if (!check.ok) return fail(check.error);
  const parsed = shopSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  // Session client: RLS also allows only owners to update shop settings.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_settings")
    .update(parsed.data)
    .eq("id", true)
    .select("id");
  if (error) return dbFailure("updateShop", error);
  if (data.length === 0) return fail("notAllowed");
  refresh();
  return ok(null);
}

export async function createUser(input: unknown): Promise<ActionResult<{ username: string }>> {
  const check = await requireOwnerAction();
  if (!check.ok) return fail(check.error);
  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));
  const { username, display_name, password, role } = parsed.data;

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: usernameToEmail(username),
    password,
    email_confirm: true, // no confirmation email: these addresses don't receive mail
    user_metadata: { display_name },
  });
  if (error) {
    if (error.code === "email_exists") {
      return fail("invalid", { username: vmsg("usernameTaken") });
    }
    if (error.code === "weak_password") return fail("invalid", { password: vmsg("password") });
    console.error("createUser", error.code, error.message);
    return fail("unknown");
  }
  if (role !== "staff") {
    const { error: roleError } = await admin
      .from("profiles")
      .update({ role })
      .eq("id", data.user.id);
    if (roleError) return dbFailure("createUser role", roleError);
  }
  refresh();
  return ok({ username });
}

export async function updateUser(input: unknown): Promise<ActionResult> {
  const check = await requireOwnerAction();
  if (!check.ok) return fail(check.error);
  const parsed = updateUserSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));
  const { user_id, display_name, role } = parsed.data;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .update({ display_name, role })
    .eq("id", user_id)
    .select("id");
  if (error) return dbFailure("updateUser", error);
  if (data.length === 0) return fail("notFound");
  refresh();
  return ok(null);
}

export async function setUserPassword(input: unknown): Promise<ActionResult> {
  const check = await requireOwnerAction();
  if (!check.ok) return fail(check.error);
  const parsed = setPasswordSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", fieldErrorsFrom(parsed.error));

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(parsed.data.user_id, {
    password: parsed.data.password,
  });
  if (error) {
    if (error.code === "weak_password") return fail("invalid", { password: vmsg("password") });
    console.error("setUserPassword", error.code, error.message);
    return fail(error.status === 404 ? "notFound" : "unknown");
  }
  return ok(null);
}

/** Deactivate (former staff) or reactivate. Their name stays on old jobs and documents. */
export async function setUserActive(input: unknown): Promise<ActionResult> {
  const check = await requireOwnerAction();
  if (!check.ok) return fail(check.error);
  const parsed = setActiveSchema.safeParse(input);
  if (!parsed.success) return fail("invalid");
  const { user_id, active } = parsed.data;
  if (!active && user_id === check.owner.id) return fail("self");

  const admin = createAdminClient();
  // Profile first: the database refuses to deactivate the last active owner.
  const { data, error } = await admin
    .from("profiles")
    .update({ is_active: active })
    .eq("id", user_id)
    .select("id");
  if (error) return dbFailure("setUserActive", error);
  if (data.length === 0) return fail("notFound");

  const { error: banError } = await admin.auth.admin.updateUserById(user_id, {
    ban_duration: active ? "none" : DEACTIVATED_BAN,
  });
  if (banError) {
    // RLS already blocks an inactive profile; the ban additionally stops sign-ins and refreshes.
    console.error("setUserActive ban", banError.code, banError.message);
  }
  refresh();
  return ok(null);
}
