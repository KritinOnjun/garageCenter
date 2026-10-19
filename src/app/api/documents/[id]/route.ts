import { getCurrentUser } from "@/lib/auth/session";
import { isUuid } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";

const SIGNED_URL_SECONDS = 60;

/** Opens a stored document: redirects to a short-lived signed Storage URL (RLS applies). */
export async function GET(_request: Request, { params }: RouteContext<"/api/documents/[id]">) {
  if (!(await getCurrentUser())) return new Response(null, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return new Response(null, { status: 404 });

  const supabase = await createClient();
  const { data: document, error } = await supabase
    .from("documents")
    .select("storage_path, file_name")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) return new Response(null, { status: 500 });
  if (!document) return new Response(null, { status: 404 });

  const { data, error: signError } = await supabase.storage
    .from("job-documents")
    .createSignedUrl(document.storage_path, SIGNED_URL_SECONDS);
  if (signError) return new Response(null, { status: 404 });
  return Response.redirect(data.signedUrl, 302);
}
