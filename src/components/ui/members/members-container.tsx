"use client";

import { MEMBERS_FIRST_PAGE, MEMBERS_PAGE_SIZE, takePreloaded } from "@/lib/data/preload-store";
import {
  RegisterMember,
} from "@/components/ui/dialogs/lazy";
import { Member, columns } from "./columns";
import { DataTable } from "./data-table";
import { getMembers } from "@/lib/data/member";
import { onPageRefresh } from "@/lib/page-refresh";
import MembersPagination from "./members-pagination";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import { useRouter } from "next/navigation";
import Loading from "../loading/members-table";
import { Input } from "../input";
import { Button } from "../button";
import { Card, CardContent, CardHeader, CardTitle } from "../card";
import { Search, RefreshCw, Users, AlertCircle, Download } from "lucide-react";
import { Badge } from "../badge";
import { cn } from "@/lib/utils";
import NetworkErrorPage from "../error-pages/network-error";
import { NetworkError, NotFoundError, UnauthorizedError, RateLimitError } from "@/core/api-error";
import NotFoundErrorPage from "../error-pages/not-found-error";
import UnauthorizedPage from "../error-pages/UnauthorizedPage";
import { lazyDialog } from "@/components/lazy-dialog";

const ExportMembersDialog = lazyDialog(() => import("./export-members-dialog").then((m) => m.ExportMembersDialog));

export default function MembersContainer({ pkgId, packageName }: { pkgId?: string; packageName?: string } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const tableColumns = useMemo(() => columns(pkgId), [pkgId]);
  const searchParams = useSearchParams();
  const [data, setData] = useState<Member[]>([]);
  const [totalMembers, setTotalMembers] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(
    () => searchParams.get("searchString") ?? ""
  );
  const page = Number(searchParams.get("page")) || 1;
  const debouncedTerm = useDebounce(searchTerm, 500);
  const searchParamsRef = useRef(searchParams);
  const activeRequestRef = useRef<number>(0);

  const fetchData = useCallback(async () => {
    const requestId = ++activeRequestRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const load = () =>
        getMembers(debouncedTerm || null, page, MEMBERS_PAGE_SIZE, undefined, pkgId, "list");
      const isFirstPage = !debouncedTerm && page === 1 && !pkgId;
      const response = isFirstPage ? await takePreloaded(MEMBERS_FIRST_PAGE, load) : await load();
      if (requestId === activeRequestRef.current) {
        setData(response.data || []);
        setTotalMembers(response.total ?? 0);
      }
    } catch (err) {
      if (requestId === activeRequestRef.current) {
        if (err instanceof NotFoundError) {
          setData([]);
          setTotalMembers(0);
        } else if (err instanceof Error) {
          setError(err);
        }
      }
    } finally {
      if (requestId === activeRequestRef.current) {
        setIsLoading(false);
      }
    }
  }, [page, debouncedTerm, pkgId]);

  useEffect(() => {
    fetchData();
  }, [fetchData, page]);

  // Saves such as "Edit member" ask the page on screen to reload its data
  useEffect(() => onPageRefresh(fetchData), [fetchData]);

  useEffect(() => {
    searchParamsRef.current = searchParams;
  });

  useEffect(() => {
    const params = new URLSearchParams(searchParamsRef.current.toString());
    if (debouncedTerm) {
      params.set("searchString", debouncedTerm);
    } else {
      params.delete("searchString");
    }
    params.set("page", "1");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [debouncedTerm, router, pathname]);

  const handlePageChange = useCallback(
    (newPage: number) => {
      if (newPage < 1) return;
      const params = new URLSearchParams(searchParams.toString());
      params.set("page", newPage.toString());
      if (debouncedTerm) params.set("searchString", debouncedTerm);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams, debouncedTerm]
  );

  const handleRefresh = async () => {
    setError(null);
    setIsRefreshing(true);
    await fetchData();
    setIsRefreshing(false);
  };

  return error instanceof NetworkError ? (
    <NetworkErrorPage />
  ) : error instanceof UnauthorizedError ? (
    <UnauthorizedPage />
  ) : (
    <Card className="w-full">
      <CardHeader className="pb-0 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Users className="h-5 w-5 sm:h-6 sm:w-6 text-muted-foreground flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <CardTitle className="text-lg sm:text-xl">
                {packageName ? `Active Members: ${packageName}` : "Members"}
              </CardTitle>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {packageName ? `All active members subscribed to this package` : "Search, open a row, get to work"}
              </p>
            </div>
          </div>
          <Badge variant="secondary" className="font-normal text-xs sm:text-sm w-fit">
            Total: {totalMembers}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-4 sm:pt-6 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md" data-walkthrough="member-search-bar">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              placeholder="Name or phone"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 min-h-[40px]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {!pkgId && (
              <>
                <RegisterMember />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setExportOpen(true)}
                  className="flex-1 sm:flex-initial min-h-[40px]"
                >
                  <Download className="mr-2 h-4 w-4" />
                  <span className="hidden sm:inline">Export Members with ID</span>
                  <span className="sm:hidden">Export ID</span>
                </Button>
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex-1 sm:flex-initial min-h-[40px]"
            >
              <RefreshCw
                className={cn("mr-2 h-4 w-4", isRefreshing && "animate-spin")}
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>

        {!pkgId && (
          <ExportMembersDialog open={exportOpen} onOpenChange={setExportOpen} />
        )}

        {error && !(error instanceof NotFoundError) && (
          <div className="mt-4 p-3 sm:p-4 rounded-md border border-destructive/30 bg-destructive/10 text-destructive flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{error.message || "Failed to load members. Please try again."}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="border-destructive/30 hover:bg-destructive/20 text-destructive hover:text-destructive flex-shrink-0 h-8 text-xs"
            >
              Retry
            </Button>
          </div>
        )}

        <div className="mt-4 sm:mt-6 rounded-md border overflow-hidden" data-walkthrough="members-table">
          {isLoading ? (
            <Loading />
          ) : error instanceof NotFoundError ? (
            <NotFoundErrorPage fetchedItem="Member" />
          ) : (
            <div className="relative">
              <DataTable columns={tableColumns} data={data} pkgId={pkgId} />
              {data.length === 0 && !isLoading && !error && (
                <div className="flex flex-col items-center justify-center py-8 sm:py-12 text-center px-4">
                  <Users className="h-10 w-10 sm:h-12 sm:w-12 text-muted-foreground/50" />
                  <h3 className="mt-3 sm:mt-4 text-base sm:text-lg font-semibold">
                    No members found
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-muted-foreground">
                    Try a name or phone number
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-3 sm:mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs sm:text-sm text-muted-foreground order-2 sm:order-1">
            Showing {data.length} of {totalMembers} members
          </p>
          <div className="order-1 sm:order-2">
            <MembersPagination
              currentPage={page}
              maxPages={Math.ceil(totalMembers / MEMBERS_PAGE_SIZE)}
              onPageChange={handlePageChange}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
