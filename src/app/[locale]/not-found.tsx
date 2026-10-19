import { SearchXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <SearchXIcon className="size-12 text-slate-400" aria-hidden />
      <h1 className="text-2xl font-semibold">{t("notFound.title")}</h1>
      <p className="max-w-md text-muted-foreground">{t("notFound.description")}</p>
      <Button nativeButton={false} render={<Link href="/" />}>
        {t("common.backToDashboard")}
      </Button>
    </main>
  );
}
