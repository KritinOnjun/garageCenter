// Create an app user (the first owner, or staff before Settings exists).
//
//   pnpm user:create --email owner@example.com --password '…' --name 'สมชาย' --role owner
//
// Uses SUPABASE_SECRET_KEY (server-only) from .env.local, or from the environment.
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile?.(".env.local");

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    password: { type: "string" },
    name: { type: "string" },
    role: { type: "string", default: "staff" },
  },
});

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const { email, password, name, role } = values;

if (!url || !secretKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.example).");
  process.exit(1);
}
if (!email || !password || !name || (role !== "owner" && role !== "staff")) {
  console.error(
    "Usage: pnpm user:create --email <email> --password <password> --name <display name> [--role owner|staff]",
  );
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
  email,
  password,
  email_confirm: true,
  user_metadata: { display_name: name },
});

if (error) {
  console.error(`Could not create user: ${error.message}`);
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
console.log(`Created ${role} ${email} (${data.user.id}).`);
