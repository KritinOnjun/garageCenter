"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { classifyFile, MAX_UPLOAD_BYTES } from "@/lib/uploads/files";
import { uploadJobDocument, type UploadError, type UploadStage, type UploadTarget } from "./upload";

export type QueueStatus = "waiting" | UploadStage | "done" | "failed";

export type QueueItem = {
  key: string;
  file: File;
  status: QueueStatus;
  error?: UploadError;
  /** Local preview for images the browser can show (not HEIC). */
  previewUrl?: string;
};

/** Files picked for upload, uploaded one at a time with per-file status. */
export function useUploadQueue() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const itemsRef = useRef(items);
  useLayoutEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Free local previews when the component goes away.
  useEffect(
    () => () => {
      for (const item of itemsRef.current)
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    },
    [],
  );

  const update = useCallback((key: string, patch: Partial<QueueItem>) => {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }, []);

  const add = useCallback((files: File[]) => {
    const added: QueueItem[] = files.map((file) => {
      const kind = classifyFile(file);
      const key = crypto.randomUUID();
      if (!kind) return { key, file, status: "failed", error: "unsupportedType" };
      if (kind === "pdf" && file.size > MAX_UPLOAD_BYTES)
        return { key, file, status: "failed", error: "tooLarge" };
      return {
        key,
        file,
        status: "waiting",
        previewUrl: kind === "image" ? URL.createObjectURL(file) : undefined,
      };
    });
    setItems((current) => [...current, ...added]);
    return added;
  }, []);

  const remove = useCallback((key: string) => {
    setItems((current) => {
      const item = current.find((i) => i.key === key);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return current.filter((i) => i.key !== key);
    });
  }, []);

  const clear = useCallback(() => {
    for (const item of itemsRef.current) if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    setItems([]);
  }, []);

  /** Uploads every waiting (and retryable failed) item; returns counts and the keys that finished. */
  const uploadAll = useCallback(
    async (target: UploadTarget, only?: QueueItem[]) => {
      const pending = (only ?? itemsRef.current).filter(
        (item) =>
          item.status === "waiting" || (item.status === "failed" && item.error === "uploadFailed"),
      );
      let uploaded = 0;
      let failed = 0;
      const doneKeys: string[] = [];
      for (const item of pending) {
        update(item.key, { status: "preparing", error: undefined });
        const result = await uploadJobDocument(item.file, target, (stage) =>
          update(item.key, { status: stage }),
        );
        if (result.ok) {
          uploaded += 1;
          doneKeys.push(item.key);
          update(item.key, { status: "done" });
        } else {
          failed += 1;
          update(item.key, { status: "failed", error: result.error });
        }
      }
      return { uploaded, failed, doneKeys };
    },
    [update],
  );

  return { items, add, remove, clear, uploadAll };
}
