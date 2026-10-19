// Reset a user's password (there is no email-based recovery: users have no email).
//
//   pnpm user:set-password --username somchai --password '…'
//
// Uses SUPABASE_SECRET_KEY (server-only) from .env.local, or from the environment.
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { normalizeUsername } from "../src/lib/auth/username";

process.loadEnvFile?.(".env.local");

const { values } = parseArgs({
  options: {
    username: { type: "string" },
    password: { type: "string" },
  },
});

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const username = normalizeUsername(values.username ?? "");
const { password } = values;

if (!url || !secretKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.example).");
  process.exit(1);
}
if (!username || !password) {
  console.error("Usage: pnpm user:set-password --username <username> --password <new password>");
  process.exit(1);
}
if (password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}

const supabase = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: profile, error: lookupError } = await supabase
  .from("profiles")
  .select("id")
  .eq("username", username)
  .maybeSingle();

if (lookupError || !profile) {
  console.error(lookupError ? lookupError.message : `No user "${username}".`);
  process.exit(1);
}

const { error } = await supabase.auth.admin.updateUserById(profile.id, { password });
if (error) {
  console.error(`Could not set the password: ${error.message}`);
  process.exit(1);
}
console.log(`Password updated for "${username}".`);
