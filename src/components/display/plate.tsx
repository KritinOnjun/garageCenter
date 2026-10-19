import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { Database } from "@/types/database";

type PlateProps = {
  plateType: Database["public"]["Enums"]["plate_type"];
  plateNumber: string | null;
  province: string | null;
  size?: "default" | "lg";
  className?: string;
};

/** A Thai number plate: number on top, province below (always in Thai, like the real plate). */
export function Plate({
  plateType,
  plateNumber,
  province,
  size = "default",
  className,
}: PlateProps) {
  const t = useTranslations("plate");
  if (plateType === "none" || !plateNumber) {
    return (
      <span
        className={cn(
          "inline-flex rounded-md border border-dashed border-slate-400 px-2 py-0.5 text-slate-700",
          className,
        )}
      >
        {t("none")}
      </span>
    );
  }
  const red = plateType === "red";
  return (
    <span
      className={cn(
        "inline-flex flex-col items-center rounded-md border-2 px-2 leading-tight",
        red ? "border-red-700 bg-red-700 text-white" : "border-slate-800 bg-white text-slate-900",
        size === "lg" ? "min-w-36 py-1" : "min-w-24 py-0.5",
        className,
      )}
      lang="th"
    >
      <span
        className={cn(
          "font-semibold tracking-wide whitespace-nowrap",
          size === "lg" ? "text-2xl" : "text-base",
        )}
      >
        {plateNumber}
      </span>
      {province && (
        <span className={cn("whitespace-nowrap", size === "lg" ? "text-base" : "text-sm")}>
          {province}
        </span>
      )}
      {red && <span className="sr-only">{t("red")}</span>}
    </span>
  );
}
