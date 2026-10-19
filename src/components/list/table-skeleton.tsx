import { Skeleton } from "@/components/ui/skeleton";

/** Loading placeholder shaped like a list table. */
export function TableSkeleton({ rows = 8, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="divide-y" aria-hidden>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex gap-6 px-4 py-4">
          {Array.from({ length: columns }, (_, column) => (
            <Skeleton key={column} className={column === 0 ? "h-5 w-1/3" : "h-5 flex-1"} />
          ))}
        </div>
      ))}
    </div>
  );
}
