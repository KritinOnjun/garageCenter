"use client";

import {
  classifyFile,
  JPEG_QUALITY,
  MAX_IMAGE_SIDE,
  MAX_UPLOAD_BYTES,
  scaledSize,
  withExtension,
} from "./files";

export type PreparedUpload = {
  blob: Blob;
  fileName: string;
  mimeType: "application/pdf" | "image/jpeg";
  extension: "pdf" | "jpg";
};

export type PrepareError = "unsupportedType" | "tooLarge" | "convertFailed";

export type PrepareResult =
  { ok: true; upload: PreparedUpload } | { ok: false; error: PrepareError };

/**
 * Makes a picked file ready for upload:
 *   PDF  → as is (≤ 20 MB)
 *   HEIC → converted to JPEG in the browser (most browsers can't show HEIC), then like any photo
 *   photo → scaled to ≤ 2000 px and re-encoded as JPEG, unless it already is a small JPEG
 */
export async function prepareUpload(
  file: File,
  onStage?: (stage: "converting" | "preparing") => void,
): Promise<PrepareResult> {
  const kind = classifyFile(file);
  if (!kind) return { ok: false, error: "unsupportedType" };

  if (kind === "pdf") {
    if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "tooLarge" };
    return {
      ok: true,
      upload: { blob: file, fileName: file.name, mimeType: "application/pdf", extension: "pdf" },
    };
  }

  let source: Blob = file;
  if (kind === "heic") {
    onStage?.("converting");
    try {
      // Loaded only when needed: the HEIC decoder is a few MB.
      const { heicTo } = await import("heic-to/next");
      source = await heicTo({ blob: file, type: "image/jpeg", quality: 0.92 });
    } catch (error) {
      console.error("HEIC conversion failed", error);
      return { ok: false, error: "convertFailed" };
    }
  }

  onStage?.("preparing");
  let blob: Blob;
  try {
    blob = await toJpeg(source, kind === "image" && file.type === "image/jpeg");
  } catch (error) {
    console.error("image preparation failed", error);
    return { ok: false, error: "convertFailed" };
  }
  if (blob.size > MAX_UPLOAD_BYTES) return { ok: false, error: "tooLarge" };
  return {
    ok: true,
    upload: {
      blob,
      fileName: withExtension(file.name, "jpg"),
      mimeType: "image/jpeg",
      extension: "jpg",
    },
  };
}

const SMALL_JPEG_BYTES = 1.5 * 1024 * 1024;

async function toJpeg(source: Blob, isJpeg: boolean): Promise<Blob> {
  // createImageBitmap applies the EXIF orientation, so phone photos stay upright.
  const bitmap = await createImageBitmap(source, { imageOrientation: "from-image" });
  try {
    if (
      isJpeg &&
      bitmap.width <= MAX_IMAGE_SIDE &&
      bitmap.height <= MAX_IMAGE_SIDE &&
      source.size <= SMALL_JPEG_BYTES
    ) {
      return source; // already small enough: don't lose quality re-encoding it
    }
    const { width, height } = scaledSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no 2d context");
    context.fillStyle = "#ffffff"; // transparent PNGs → white, not black
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))),
        "image/jpeg",
        JPEG_QUALITY,
      ),
    );
  } finally {
    bitmap.close();
  }
}
