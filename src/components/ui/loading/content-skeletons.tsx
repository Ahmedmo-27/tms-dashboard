import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Rows of a checklist or directory: a mark, two lines of text, and a badge. */
export function ListSkeleton({
  rows = 6,
  label = "Loading",
  className,
}: {
  rows?: number;
  label?: string;
  className?: string;
}) {
  return (
    <div role="status" aria-label={label} className={cn("divide-y divide-border rounded-md border", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-4">
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** A progress summary above a checklist. */
export function ChecklistSkeleton({ rows = 5, label = "Loading checklist" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-4">
      <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-5 w-48 max-w-full" />
          <Skeleton className="h-5 w-12" />
        </div>
        <Skeleton className="h-2.5 w-full rounded-full" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 rounded-md border p-3">
            <Skeleton className="h-5 w-5 shrink-0" />
            <Skeleton className={cn("h-4", i % 2 ? "w-1/2" : "w-2/3")} />
          </div>
        ))}
      </div>
    </div>
  );
}

function HeaderSkeleton() {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
      </div>
      <Skeleton className="h-9 w-32" />
    </div>
  );
}

export function MaintenanceSkeleton() {
  return (
    <div className="flex min-h-full flex-col gap-6 p-4 sm:p-8">
      <HeaderSkeleton />
      <ChecklistSkeleton rows={7} label="Loading maintenance checklist" />
    </div>
  );
}

export function ReportSkeleton() {
  return (
    <div role="status" aria-label="Loading report" className="space-y-6 p-4 sm:p-6">
      <HeaderSkeleton />
      <Skeleton className="h-16 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-xl border bg-card p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-14" />
          </div>
        ))}
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}
