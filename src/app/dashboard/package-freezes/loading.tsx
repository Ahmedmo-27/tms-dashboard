import { SkeletonTable } from "@/components/ui/loading/skeleton-table";

export default function Loading() {
  return (
    <div className="p-4 sm:p-6">
      <SkeletonTable columns={6} rows={8} showPagination={false} />
    </div>
  );
}
