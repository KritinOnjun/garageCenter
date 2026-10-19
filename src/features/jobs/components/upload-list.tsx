"use client";

import {
  CheckCircle2Icon,
  FileTextIcon,
  ImageIcon,
  RotateCwIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { QueueItem } from "../use-upload-queue";

type UploadListProps = {
  items: QueueItem[];
  onRemove?: (key: string) => void;
  onRetry?: () => void;
};

/** Picked files with their upload state. */
export function UploadList({ items, onRemove, onRetry }: UploadListProps) {
  const t = useTranslations("jobs.documents");
  if (items.length === 0) return null;
  const busy = items.some(
    (i) => i.status === "preparing" || i.status === "converting" || i.status === "uploading",
  );
  const retryable = items.some((i) => i.status === "failed" && i.error === "uploadFailed");

  return (
    <div className="grid gap-2">
      <ul className="grid gap-2" aria-live="polite">
        {items.map((item) => {
          const working =
            item.status === "preparing" ||
            item.status === "converting" ||
            item.status === "uploading";
          const Icon = item.file.type === "application/pdf" ? FileTextIcon : ImageIcon;
          return (
            <li
              key={item.key}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 ring-1",
                item.status === "failed" ? "bg-red-50 ring-red-200" : "bg-white ring-slate-200",
              )}
            >
              {item.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- local blob preview, nothing to optimize
                <img
                  src={item.previewUrl}
                  alt=""
                  className="size-10 shrink-0 rounded object-cover"
                />
              ) : (
                <Icon
                  className="size-10 shrink-0 rounded bg-slate-100 p-2 text-slate-500"
                  aria-hidden
                />
              )}
              <span className="grid min-w-0 flex-1">
                <span className="truncate">{item.file.name}</span>
                <span
                  className={cn(
                    "flex items-center gap-1.5 text-sm",
                    item.status === "failed" ? "text-red-800" : "text-muted-foreground",
                  )}
                >
                  {working && <Spinner className="size-3.5" />}
                  {item.status === "done" && (
                    <CheckCircle2Icon className="size-4 text-emerald-700" aria-hidden />
                  )}
                  {item.status === "failed" && <TriangleAlertIcon className="size-4" aria-hidden />}
                  {item.status === "failed" && item.error
                    ? t(`errors.${item.error}`)
                    : t(`status.${item.status}`)}
                </span>
              </span>
              {onRemove && !working && item.status !== "done" && (
                <Button variant="ghost" size="icon-sm" onClick={() => onRemove(item.key)}>
                  <XIcon aria-hidden />
                  <span className="sr-only">{t("removeFile")}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {onRetry && retryable && !busy && (
        <Button variant="outline" className="w-fit" onClick={onRetry}>
          <RotateCwIcon data-icon="inline-start" aria-hidden />
          {t("retry")}
        </Button>
      )}
    </div>
  );
}
