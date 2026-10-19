import { SearchXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Not found inside the signed-in area: keeps the sidebar and top bar. */
export default function AppNotFound() {
  const t = useTranslations();
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-xl bg-white px-6 py-12 text-center ring-1 ring-slate-200">
      <SearchXIcon className="size-10 text-slate-400" aria-hidden />
      <h1 className="text-xl font-semibold">{t("notFound.title")}</h1>
      <p className="text-muted-foreground">{t("notFound.description")}</p>
      <Link href="/" className={buttonVariants()}>
        {t("common.backToDashboard")}
      </Link>
    </div>
  );
}
