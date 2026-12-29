"use client";

import { SkeletonTable } from "@/components/ui/loading/skeleton-table";
import { useCallback, useEffect, useState } from "react";
import { getTickets, Ticket } from "@/lib/data/tickets";
import { TicketColumnsWrapper } from "./columns";
import { DataTable } from "./data-table";
import { CreateTicketModal } from "./create-ticket-modal";
import { Card, CardContent, CardHeader, CardTitle } from "../card";
import { Button } from "../button";
import { Input } from "../input";
import { Badge } from "../badge";
import { Search, RefreshCw, Ticket as TicketIcon, Plus } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import toast from "react-hot-toast";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "rejected", label: "Rejected" },
];

const PAGE_SIZE = 10;

export default function TicketsContainer() {
  const [data, setData] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const debouncedSearch = useDebounce(search, 400);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await getTickets(status, debouncedSearch || null, page, PAGE_SIZE);
      setData(res.data);
      setTotal(res.total);
    } catch {
      setData([]);
      setTotal(0);
      setFetchError("Failed to load tickets. Please try again.");
      toast.error("Failed to load tickets");
    }
    setIsLoading(false);
  }, [status, debouncedSearch, page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setPage(1);
  }, [status, debouncedSearch]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchData();
    setIsRefreshing(false);
  };

  const { columns, modal } = TicketColumnsWrapper({
    onChanged: fetchData,
    showBranch: true,
  });
  const maxPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <Card className="w-full">
        <CardHeader className="pb-0 p-4 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <TicketIcon className="h-5 w-5 sm:h-6 sm:w-6 text-muted-foreground flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <CardTitle className="text-lg sm:text-xl truncate">Support Tickets</CardTitle>
                <p className="text-xs sm:text-sm text-muted-foreground truncate">
                  Support requests from members, coaches, and staff
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="font-normal text-xs sm:text-sm w-fit">
                Total: {total}
              </Badge>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Ticket
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-4 sm:pt-6 p-4 sm:p-6">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <Button
                key={tab.value}
                variant={status === tab.value ? "default" : "outline"}
                size="sm"
                onClick={() => setStatus(tab.value)}
              >
                {tab.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 lg:max-w-md">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search name, phone, email, creator..."
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-4 min-h-[40px]"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw className={cn("mr-2 h-4 w-4", isRefreshing && "animate-spin")} />
              Refresh
            </Button>
          </div>

          {fetchError && (
            <div className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive">
              {fetchError}
            </div>
          )}

          <div className="rounded-md border">
            {isLoading ? (
              <SkeletonTable columns={6} rows={8} showSearch={false} showActions={false} showPagination={false} />
            ) : (
              <DataTable columns={columns} data={data} />
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground text-center sm:text-left">
              Page {page} of {maxPages} · {total} total
            </p>
            <div className="flex justify-center sm:justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= maxPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      {modal}
      <CreateTicketModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={fetchData}
      />
    </>
  );
}
