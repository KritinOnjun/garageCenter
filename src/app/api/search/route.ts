import type { NextRequest } from "next/server";
import type { SearchResult } from "@/features/search/types";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const PER_KIND = 6;

/** Global search (top bar): ?q= → customers, vehicles and jobs (search_all; RLS applies). */
export async function GET(request: NextRequest) {
  if (!(await getCurrentUser())) return Response.json({ error: "session" }, { status: 401 });
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) ?? "";
  if (q.length < 2) return Response.json({ results: [] });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_all", { q, max_results: PER_KIND });
  if (error) {
    console.error("search failed", error.code, error.message);
    return Response.json({ error: "unknown" }, { status: 500 });
  }
  return Response.json({ results: data as SearchResult[] });
}
