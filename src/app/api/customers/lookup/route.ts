import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { normalizePhone } from "@/lib/normalize";
import { isUuid } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";

export type CustomerOption = { id: string; full_name: string; phone_1: string };

const LIMIT = 10;

/**
 * Customer lookup for pickers and duplicate checks (signed-in users only; RLS applies).
 *   ?q=สมชาย        → up to 10 customers matching name / phone / address
 *   ?phone=081…     → customers with exactly this phone (excluding ?exclude=<id>)
 */
export async function GET(request: NextRequest) {
  if (!(await getCurrentUser())) return Response.json({ error: "session" }, { status: 401 });

  const params = request.nextUrl.searchParams;
  const supabase = await createClient();

  const phone = normalizePhone(params.get("phone"));
  if (phone) {
    let query = supabase
      .from("customers")
      .select("id, full_name, phone_1")
      .is("deleted_at", null)
      .or(`phone_1_digits.eq.${phone},phone_2_digits.eq.${phone}`)
      .limit(LIMIT);
    const exclude = params.get("exclude");
    if (exclude && isUuid(exclude)) query = query.neq("id", exclude);
    const { data, error } = await query;
    if (error) return Response.json({ error: "unknown" }, { status: 500 });
    return Response.json({ customers: data satisfies CustomerOption[] });
  }

  const q = params.get("q")?.trim().slice(0, 100) ?? "";
  if (q.length < 2) return Response.json({ customers: [] });
  // updated_at must be selected to order an RPC result by it.
  const { data, error } = await supabase
    .rpc("filter_customers", { q })
    .select("id, full_name, phone_1, updated_at")
    .order("updated_at", { ascending: false })
    .limit(LIMIT);
  if (error) {
    console.error("customer lookup failed", error.code, error.message);
    return Response.json({ error: "unknown" }, { status: 500 });
  }
  const customers: CustomerOption[] = data.map(({ id, full_name, phone_1 }) => ({
    id,
    full_name,
    phone_1,
  }));
  return Response.json({ customers });
}
