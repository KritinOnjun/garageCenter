import { HammerIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Placeholder for pages built in later phases. */
export function ComingSoon({ className }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <section
      className={cn(
        "flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center",
        className,
      )}
    >
      <HammerIcon className="size-10 text-brand-700" aria-hidden />
      <h2 className="text-lg font-semibold">{t("comingSoonTitle")}</h2>
      <p className="text-muted-foreground">{t("comingSoonDescription")}</p>
    </section>
  );
}
