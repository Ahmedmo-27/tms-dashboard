import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

const WIDTHS = ["w-3/4", "w-1/2", "w-2/3", "w-2/5"];

/** Placeholder rows for a table whose header is already on screen. */
export function TableRowsSkeleton({
  rows = 6,
  columns,
  label = "Loading",
}: {
  rows?: number;
  columns: number;
  label?: string;
}) {
  return Array.from({ length: rows }, (_, row) => (
    <TableRow key={row} className="hover:bg-transparent" aria-hidden={row > 0}>
      {Array.from({ length: columns }, (_, column) => (
        <TableCell key={column} className="py-4">
          {row === 0 && column === 0 && <span className="sr-only" role="status">{label}</span>}
          <Skeleton className={`h-4 ${WIDTHS[(row + column) % WIDTHS.length]}`} />
        </TableCell>
      ))}
    </TableRow>
  ));
}
