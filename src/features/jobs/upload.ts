"use client";

import { createClient } from "@/lib/supabase/client";
import { documentPath, type DocType } from "@/lib/uploads/files";
import { prepareUpload, type PrepareError } from "@/lib/uploads/prepare";
import { addDocument } from "./actions";

export type UploadStage = "preparing" | "converting" | "uploading";
export type UploadError = PrepareError | "uploadFailed";

export type UploadTarget = { vehicleId: string; jobId: string; docType: DocType };

/**
 * Prepares one file (HEIC → JPEG, resize), uploads it straight from the browser to
 * the private Storage bucket (Server Actions can't take 20 MB), then records it.
 */
export async function uploadJobDocument(
  file: File,
  target: UploadTarget,
  onStage: (stage: UploadStage) => void,
): Promise<{ ok: true; documentId: string } | { ok: false; error: UploadError }> {
  const prepared = await prepareUpload(file, onStage);
  if (!prepared.ok) return prepared;

  onStage("uploading");
  const { blob, fileName, mimeType, extension } = prepared.upload;
  const path = documentPath(target.vehicleId, target.jobId, target.docType, extension);
  const supabase = createClient();
  const { error: storageError } = await supabase.storage
    .from("job-documents")
    .upload(path, blob, { contentType: mimeType, upsert: false, cacheControl: "3600" });
  if (storageError) {
    console.error("storage upload failed", storageError.message);
    return { ok: false, error: "uploadFailed" };
  }

  const result = await addDocument({
    job_id: target.jobId,
    doc_type: target.docType,
    storage_path: path,
    file_name: fileName,
    mime_type: mimeType,
    size_bytes: blob.size,
  });
  if (!result.ok) return { ok: false, error: "uploadFailed" };
  return { ok: true, documentId: result.data.id };
}
