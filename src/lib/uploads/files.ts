// Pure helpers for document uploads (shared by the browser code and unit tests).

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
/** Photos are scaled down to at most this many pixels on the longest side. */
export const MAX_IMAGE_SIDE = 2000;
export const JPEG_QUALITY = 0.85;

/** For <input accept>. HEIC files often have no MIME type on Windows, so list extensions too. */
export const ACCEPTED_FILES =
  "application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif";

export type FileKind = "pdf" | "image" | "heic";

const EXTENSION_KIND: Record<string, FileKind> = {
  pdf: "pdf",
  jpg: "image",
  jpeg: "image",
  png: "image",
  webp: "image",
  heic: "heic",
  heif: "heic",
};

const MIME_KIND: Record<string, FileKind> = {
  "application/pdf": "pdf",
  "image/jpeg": "image",
  "image/png": "image",
  "image/webp": "image",
  "image/heic": "heic",
  "image/heif": "heic",
  "image/heic-sequence": "heic",
  "image/heif-sequence": "heic",
};

/** What kind of file this is, by MIME type or (when the browser gives none) by extension. */
export function classifyFile(file: { name: string; type: string }): FileKind | null {
  const byMime = MIME_KIND[file.type.toLowerCase()];
  if (byMime) return byMime;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return file.type === "" || file.type === "application/octet-stream"
    ? (EXTENSION_KIND[extension] ?? null)
    : null;
}

/** "IMG_1234.HEIC" → "IMG_1234.jpg". Names without an extension get one. */
export function withExtension(fileName: string, extension: string): string {
  const base = fileName.replace(/\.[^./\\]+$/, "").trim() || "file";
  return `${base}.${extension}`.slice(-255);
}

/** Size that fits inside max × max, keeping the aspect ratio (never enlarges). */
export function scaledSize(width: number, height: number, max = MAX_IMAGE_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export const DOC_TYPES = [
  "intake_form",
  "work_order",
  "repair_list",
  "invoice_scan",
  "photo",
  "other",
] as const;
export type DocType = (typeof DOC_TYPES)[number];

/** Storage key: {vehicle_id}/{job_id}/{doc_type}/{uuid}.{ext} (ASCII only: Storage rejects Thai keys). */
export function documentPath(
  vehicleId: string,
  jobId: string,
  docType: DocType,
  extension: "pdf" | "jpg",
) {
  return `${vehicleId}/${jobId}/${docType}/${crypto.randomUUID()}.${extension}`;
}
