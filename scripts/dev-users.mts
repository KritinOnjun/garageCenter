// Local development only: (re)create the test users after `pnpm db:reset`.
//   owner / owner-pass-2026 (owner)    staff / staff-pass-2026 (staff)
// Refuses to run against anything but a local Supabase.
import { createClient } from "@supabase/supabase-js";
import { usernameToEmail } from "../src/lib/auth/username";

process.loadEnvFile?.(".env.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!secretKey || !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  console.error("dev-users only runs against a local Supabase (see .env.local).");
  process.exit(1);
}

const supabase = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const users = [
  { username: "owner", password: "owner-pass-2026", name: "สมชาย", role: "owner" },
  { username: "staff", password: "staff-pass-2026", name: "Somsak", role: "staff" },
] as const;

for (const user of users) {
  const { data, error } = await supabase.auth.admin.createUser({
    email: usernameToEmail(user.username),
    password: user.password,
    email_confirm: true,
    user_metadata: { display_name: user.name },
  });
  if (error) {
    if (error.code === "email_exists") {
      console.log(`"${user.username}" already exists.`);
      continue;
    }
    console.error(`Could not create "${user.username}": ${error.message}`);
    process.exit(1);
  }
  const { error: roleError } = await supabase
    .from("profiles")
    .update({ role: user.role })
    .eq("id", data.user.id);
  if (roleError) {
    console.error(`Could not set the role of "${user.username}": ${roleError.message}`);
    process.exit(1);
  }
  console.log(`Created ${user.role} "${user.username}".`);
}
