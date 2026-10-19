"use client";

import { UploadCloudIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ACCEPTED_FILES } from "@/lib/uploads/files";

type FileDropzoneProps = {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
};

/** Drag-and-drop area with a "choose files" button (multiple files). */
export function FileDropzone({ onFiles, disabled, label, className }: FileDropzoneProps) {
  const t = useTranslations("jobs.documents");
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function take(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (files.length > 0) onFiles(files);
  }

  return (
    <div
      onDragOver={(event) => {
        if (disabled) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) take(event.dataTransfer.files);
      }}
      className={cn(
        "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors",
        dragging ? "border-brand-600 bg-brand-50" : "border-slate-300 bg-slate-50",
        disabled && "opacity-60",
        className,
      )}
    >
      <UploadCloudIcon className="size-10 text-brand-700" aria-hidden />
      {label && <p className="font-medium">{label}</p>}
      <p>
        {t("drop")}{" "}
        <label
          htmlFor={inputId}
          className={cn(
            "cursor-pointer font-semibold text-link underline underline-offset-4 has-focus-visible:ring-3",
            disabled && "pointer-events-none",
          )}
        >
          {t("choose")}
          <input
            ref={input}
            id={inputId}
            type="file"
            multiple
            accept={ACCEPTED_FILES}
            disabled={disabled}
            className="sr-only"
            onChange={(event) => {
              take(event.target.files);
              event.target.value = ""; // allow picking the same file again
            }}
          />
        </label>
      </p>
      <p className="text-sm text-muted-foreground">{t("hint")}</p>
    </div>
  );
}
