// Create an app user: the first owner after a deploy (later users are added in Settings).
//
//   pnpm user:create --username somchai --password '…' --name 'สมชาย' --role owner
//
// Users sign in with the username; no email is needed or sent.
// Uses SUPABASE_SECRET_KEY (server-only) from .env.local, or from the environment.
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { isValidUsername, normalizeUsername, usernameToEmail } from "../src/lib/auth/username";

process.loadEnvFile?.(".env.local");

const { values } = parseArgs({
  options: {
    username: { type: "string" },
    password: { type: "string" },
    name: { type: "string" },
    role: { type: "string", default: "staff" },
  },
});

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const { password, name, role } = values;
const username = normalizeUsername(values.username ?? "");

if (!url || !secretKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.example).");
  process.exit(1);
}
if (!username || !password || !name || (role !== "owner" && role !== "staff")) {
  console.error(
    "Usage: pnpm user:create --username <username> --password <password> --name <display name> [--role owner|staff]",
  );
  process.exit(1);
}
if (!isValidUsername(username)) {
  console.error("Username: 3–32 characters, a–z 0–9 . _ - only, starting with a letter or digit.");
  process.exit(1);
}
if (password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}

const supabase = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data, error } = await supabase.auth.admin.createUser({
  email: usernameToEmail(username),
  password,
  // Created confirmed: no confirmation email is ever sent.
  email_confirm: true,
  user_metadata: { display_name: name },
});

if (error) {
  console.error(
    error.code === "email_exists"
      ? `Username "${username}" is already taken.`
      : `Could not create user: ${error.message}`,
  );
  process.exit(1);
}

// The profile row is created by a database trigger as "staff"; set the real role.
const { error: roleError } = await supabase
  .from("profiles")
  .update({ role })
  .eq("id", data.user.id);

if (roleError) {
  console.error(`User created, but setting the role failed: ${roleError.message}`);
  process.exit(1);
}
console.log(`Created ${role} "${username}" (${data.user.id}).`);
