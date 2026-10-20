import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function getShopSettings() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_settings")
    .select("shop_name, shop_name_en, address, phone, tax_id")
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * All app users with their last sign-in (from Auth). Uses the secret key:
 * call only after requireOwner().
 */
export async function listUsers() {
  const admin = createAdminClient();
  const [profiles, auth] = await Promise.all([
    admin
      .from("profiles")
      .select("id, username, display_name, role, is_active, created_at")
      .order("created_at"),
    admin.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  if (profiles.error) throw profiles.error;
  if (auth.error) throw auth.error;
  const lastSignIn = new Map(
    auth.data.users.map((user) => [user.id, user.last_sign_in_at ?? null]),
  );
  return profiles.data.map((profile) => ({
    ...profile,
    last_sign_in_at: lastSignIn.get(profile.id) ?? null,
  }));
}

export type UserRow = Awaited<ReturnType<typeof listUsers>>[number];
