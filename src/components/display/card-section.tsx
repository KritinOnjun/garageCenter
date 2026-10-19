import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** White card with a heading, used on detail pages. */
export function CardSection({
  title,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl bg-white ring-1 ring-slate-200", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {actions}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

/** Label / value rows for detail cards. */
export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-3">
      {items.map((item) => (
        <div key={item.label} className="grid gap-0.5 sm:grid-cols-[10rem_1fr] sm:gap-4">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="break-words whitespace-pre-line">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
