"use client";

import { ExternalLinkIcon, EyeIcon, FileTextIcon, Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { FileDropzone } from "@/components/form/file-dropzone";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AppLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/format/date";
import { useActionErrorMessage } from "@/lib/use-action-error";
import { DOC_TYPES, type DocType } from "@/lib/uploads/files";
import { deleteDocument } from "../actions";
import type { JobDocument } from "../queries";
import { useUploadQueue } from "../use-upload-queue";
import { UploadList } from "./upload-list";

type JobDocumentsProps = {
  jobId: string;
  vehicleId: string;
  documents: JobDocument[];
};

/** Upload (per document type), thumbnails, preview, delete. */
export function JobDocuments({ jobId, vehicleId, documents }: JobDocumentsProps) {
  const t = useTranslations();
  const locale = useLocale() as AppLocale;
  const errorMessage = useActionErrorMessage();
  const typeSelectId = useId();
  const [docType, setDocType] = useState<DocType>("photo");
  const [preview, setPreview] = useState<JobDocument | null>(null);
  const [toDelete, setToDelete] = useState<JobDocument | null>(null);
  const [isDeleting, startDelete] = useTransition();
  const queue = useUploadQueue();
  const busy = queue.items.some((i) => ["preparing", "converting", "uploading"].includes(i.status));

  async function onFiles(files: File[]) {
    const added = queue.add(files);
    const { uploaded, doneKeys } = await queue.uploadAll({ vehicleId, jobId, docType }, added);
    if (uploaded > 0) toast.success(t("jobs.documents.uploaded", { count: uploaded }));
    // Uploaded files now appear in the grid (from the server); only failed ones stay listed.
    for (const key of doneKeys) queue.remove(key);
  }

  function confirmDelete() {
    if (!toDelete) return;
    startDelete(async () => {
      const result = await deleteDocument(toDelete.id);
      if (!result.ok) toast.error(errorMessage(result.error));
      else toast.success(t("jobs.documents.deleted"));
      setToDelete(null);
    });
  }

  const groups = DOC_TYPES.map((type) => ({
    type,
    docs: documents.filter((d) => d.doc_type === type),
  })).filter((g) => g.docs.length > 0);

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor={typeSelectId} className="font-medium">
            {t("jobs.documents.type")}
          </label>
          <select
            id={typeSelectId}
            value={docType}
            onChange={(event) => setDocType(event.target.value as DocType)}
            disabled={busy}
            className="h-10 rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {DOC_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`docType.${type}`)}
              </option>
            ))}
          </select>
        </div>
        <FileDropzone onFiles={onFiles} disabled={busy} />
        <UploadList
          items={queue.items}
          onRemove={busy ? undefined : queue.remove}
          onRetry={() => queue.uploadAll({ vehicleId, jobId, docType })}
        />
      </div>

      {groups.length === 0 ? (
        <p className="text-muted-foreground">{t("jobs.documents.none")}</p>
      ) : (
        groups.map((group) => (
          <section key={group.type} className="grid gap-3">
            <h3 className="font-semibold">{t(`docType.${group.type}`)}</h3>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {group.docs.map((doc) => {
                const isImage = doc.mime_type.startsWith("image/");
                return (
                  <li
                    key={doc.id}
                    className="grid overflow-hidden rounded-lg bg-white ring-1 ring-slate-200"
                  >
                    <button
                      type="button"
                      onClick={() => setPreview(doc)}
                      className="flex h-36 items-center justify-center bg-slate-100 outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
                    >
                      {isImage && doc.url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed Storage URL
                        <img
                          src={doc.url}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <FileTextIcon className="size-12 text-slate-500" aria-hidden />
                      )}
                      <span className="sr-only">
                        {t("jobs.documents.preview", { name: doc.file_name })}
                      </span>
                    </button>
                    <div className="grid gap-1 p-3">
                      <span className="truncate font-medium" title={doc.file_name}>
                        {doc.file_name}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {t("jobs.documents.uploadedBy", {
                          date: formatDate(doc.created_at, locale, "dateTime"),
                          name: doc.uploader?.display_name ?? "—",
                        })}
                      </span>
                      <div className="mt-1 flex gap-1">
                        <Button variant="ghost" size="icon-sm" onClick={() => setPreview(doc)}>
                          <EyeIcon aria-hidden />
                          <span className="sr-only">
                            {t("jobs.documents.preview", { name: doc.file_name })}
                          </span>
                        </Button>
                        <a
                          href={`/api/documents/${doc.id}`}
                          target="_blank"
                          rel="noopener"
                          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                        >
                          <ExternalLinkIcon aria-hidden />
                          <span className="sr-only">{t("jobs.documents.open")}</span>
                        </a>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="ml-auto text-destructive hover:bg-red-50"
                          onClick={() => setToDelete(doc)}
                        >
                          <Trash2Icon aria-hidden />
                          <span className="sr-only">{t("jobs.documents.delete")}</span>
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <Dialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent closeLabel={t("common.close")} className="sm:max-w-5xl">
          {preview && (
            <>
              <DialogHeader className="pr-10">
                <DialogTitle className="truncate">{preview.file_name}</DialogTitle>
              </DialogHeader>
              {preview.mime_type.startsWith("image/") && preview.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed Storage URL
                <img
                  src={preview.url}
                  alt={preview.file_name}
                  className="max-h-[75vh] w-full object-contain"
                />
              ) : preview.url ? (
                <iframe
                  src={preview.url}
                  title={preview.file_name}
                  className="h-[75vh] w-full rounded-md ring-1 ring-slate-200"
                />
              ) : null}
              <a
                href={`/api/documents/${preview.id}`}
                target="_blank"
                rel="noopener"
                className={buttonVariants({ variant: "outline", className: "w-fit" })}
              >
                <ExternalLinkIcon data-icon="inline-start" aria-hidden />
                {t("jobs.documents.open")}
              </a>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("jobs.documents.deleteTitle", { name: toDelete?.file_name ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("jobs.documents.deleteDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{t("common.cancel")}</AlertDialogCancel>
            <Button
              className="bg-destructive text-white hover:bg-red-800"
              onClick={confirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? t("common.deleting") : t("jobs.documents.delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
