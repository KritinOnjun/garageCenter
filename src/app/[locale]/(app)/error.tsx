"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useTranslations();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-xl bg-white px-6 py-12 text-center ring-1 ring-slate-200"
    >
      <TriangleAlertIcon className="size-10 text-destructive" aria-hidden />
      <h1 className="text-xl font-semibold">{t("errorPage.title")}</h1>
      <p className="text-muted-foreground">{t("errorPage.description")}</p>
      <Button onClick={() => retry()}>{t("common.retry")}</Button>
    </div>
  );
}
