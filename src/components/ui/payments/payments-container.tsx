"use client";

import { refreshPageData } from "@/lib/page-refresh";
import { Payment, columns, getPaymentColumns } from "./columns";
import { DataTable } from "./data-table";
import { useAppSelector } from "@/lib/hooks";
import { isManagementRole, isBranchScopedRole } from "@/lib/config/roles";
import { Card, CardHeader, CardTitle, CardContent } from "../card";
import { Input } from "../input";
import { Button } from "../button";
import { Badge } from "../badge";
import { Skeleton } from "../skeleton";
import {
  Search,
  RefreshCw,
  Download,
  DollarSign,
  TrendingUp,
  RotateCcw,
  Banknote,
  Calendar,
  Users,
  X,
  Loader2,
  Lock,
  KeyRound,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "../dropdown-menu";
import { useState, useMemo, useEffect, useTransition } from "react";
import { cn } from "@/lib/utils";
import { PaymentDateRangePicker } from "./payment-date-range-picker";
import { useRouter, useSearchParams } from "next/navigation";
import { format, formatDate, isSameDay } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import {
  isOutflowTransaction,
  isDeductedTransaction,
} from "@/lib/utils/parsers/payments-parser";
import { CopyPaymentsForSheetButton } from "./copy-payments-for-sheet-button";
import type { DateRange } from "react-day-picker";
import { lazyDialog } from "@/components/lazy-dialog";

const EditPaymentDialog = lazyDialog(() => import("./edit-payment-dialog").then((m) => m.EditPaymentDialog));
const DeletePaymentDialog = lazyDialog(() => import("./delete-payment-dialog").then((m) => m.DeletePaymentDialog));
const ExportPaymentsDialog = lazyDialog(() => import("./export-payments-dialog").then((m) => m.ExportPaymentsDialog));
const ExportNationalIdPaymentsDialog = lazyDialog(() => import("./export-national-id-payments-dialog").then((m) => m.ExportNationalIdPaymentsDialog));
const ManagePaymentsPinDialog = lazyDialog(() => import("../dialogs/payments/manage-pin-dialog").then((m) => m.ManagePaymentsPinDialog));

export default function PaymentsContainer({
  payments,
  initialDate,
  initialStartDate,
  initialEndDate,
  onLock,
}: {
  payments: Payment[];
  initialDate?: string;
  initialStartDate?: string;
  initialEndDate?: string;
  onLock?: () => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<
    "all" | "payments" | "deductions" | "refunds"
  >("all");

  const isOutflow = (payment: Payment) => isOutflowTransaction(payment);
  const isDeducted = (payment: Payment) => isDeductedTransaction(payment);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportNationalIdOpen, setExportNationalIdOpen] = useState(false);
  const [managePinOpen, setManagePinOpen] = useState(false);

  const currentUser = useAppSelector((state) => state.auth.user);
  const isManagement = isManagementRole(currentUser?.role);
  const isBranchAdmin = isBranchScopedRole(currentUser?.role);
  const canEdit = isManagement || isBranchAdmin;
  const canDelete = isManagement;

  const [paymentToEdit, setPaymentToEdit] = useState<Payment | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const handleOpenEdit = (p: Payment) => {
    setPaymentToEdit(p);
    setEditDialogOpen(true);
  };

  const handleOpenDelete = (p: Payment) => {
    setPaymentToDelete(p);
    setDeleteDialogOpen(true);
  };

  const tableColumns = useMemo(
    () =>
      getPaymentColumns({
        isManagement,
        canEdit,
        canDelete,
        onEdit: handleOpenEdit,
        onDelete: handleOpenDelete,
      }),
    [isManagement, canEdit, canDelete]
  );

  const effectiveStart = initialStartDate || initialDate;
  const effectiveEnd = initialEndDate || initialStartDate || initialDate;

  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    if (effectiveStart) {
      return {
        from: new Date(effectiveStart),
        to: effectiveEnd ? new Date(effectiveEnd) : new Date(effectiveStart),
      };
    }
    return undefined;
  });

  useEffect(() => {
    if (effectiveStart) {
      setDateRange({
        from: new Date(effectiveStart),
        to: effectiveEnd ? new Date(effectiveEnd) : new Date(effectiveStart),
      });
    } else {
      setDateRange(undefined);
    }
  }, [effectiveStart, effectiveEnd]);

  // Calculate payment statistics
  const stats = useMemo(() => {
    let grossPayments = 0;
    let totalRefunds = 0;
    let totalCashouts = 0;

    payments.forEach((payment) => {
      if (isDeducted(payment)) {
        return;
      }

      const amountStr = typeof payment.amount === 'string' ? payment.amount : String(payment.amount);
      const numericAmount = parseFloat(amountStr.replace(/[^0-9.-]+/g, ""));
      const val = isNaN(numericAmount) ? 0 : Math.abs(numericAmount);

      if (isOutflow(payment)) {
        if (payment.isCashOut) {
          totalCashouts += val;
        } else {
          totalRefunds += val;
        }
      } else {
        grossPayments += val;
      }
    });

    const totalRevenue = grossPayments - totalRefunds - totalCashouts;

    const todayPayments = payments.filter((payment) => {
      const timeZone = "Africa/Cairo";
      const paymentDate = formatInTimeZone(new Date(payment.paymentTime), timeZone, "MM/dd/yyyy");
      const today = formatInTimeZone(new Date(), timeZone, "MM/dd/yyyy");
      return paymentDate === today && !isOutflow(payment) && !isDeducted(payment);
    });

    const uniqueMembers = new Set(payments.map((p) => p.memberName)).size;

    const paymentMethods = payments.reduce((acc, payment) => {
      acc[payment.paymentMethod] = (acc[payment.paymentMethod] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const outflows = payments.filter((p) => isOutflow(p));
    const deductions = payments.filter((p) => isDeducted(p));
    const refundCount = payments.filter((p) => isOutflow(p) && !p.isCashOut).length;
    const cashoutCount = payments.filter((p) => isOutflow(p) && p.isCashOut).length;

    return {
      totalAmount: totalRevenue,
      grossPayments,
      totalRefunds,
      totalCashouts,
      totalPayments: payments.filter((p) => !isOutflow(p) && !isDeducted(p)).length,
      todayPayments: todayPayments.length,
      totalOutflows: outflows.length,
      refundCount,
      cashoutCount,
      totalDeductions: deductions.length,
      uniqueMembers,
      paymentMethods,
    };
  }, [payments]);

  // Filter payments based on search and method
  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      const matchesSearch =
        searchTerm === "" ||
        (payment.memberName ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (payment.phone ?? "").includes(searchTerm) ||
        (payment.purpose ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (payment.refundReason ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (payment.note ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (payment.location ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (payment.rawPayment?.orderId ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (payment.rawPayment?.coachName ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (payment.rawPayment?.coachEmail ?? "").toLowerCase().includes(searchTerm.toLowerCase());

      const matchesMethod =
        selectedMethod === null || payment.paymentMethod === selectedMethod;

      const matchesType = 
        selectedType === "all" || 
        (selectedType === "payments" && !isOutflow(payment) && !isDeducted(payment)) ||
        (selectedType === "deductions" && isDeducted(payment)) ||
        (selectedType === "refunds" && isOutflow(payment));

      return matchesSearch && matchesMethod && matchesType;
    });
  }, [payments, searchTerm, selectedMethod, selectedType]);

  const isViewingToday = useMemo(() => {
    const todayCairo = formatInTimeZone(new Date(), "Africa/Cairo", "yyyy-MM-dd");
    if (!dateRange?.from) return true;
    const fromCairo = formatInTimeZone(dateRange.from, "Africa/Cairo", "yyyy-MM-dd");
    const toCairo = dateRange.to
      ? formatInTimeZone(dateRange.to, "Africa/Cairo", "yyyy-MM-dd")
      : fromCairo;
    return fromCairo === todayCairo && toCairo === todayCairo;
  }, [dateRange]);

  const hasDateInUrl =
    searchParams.has("date") ||
    searchParams.has("startDate") ||
    searchParams.has("endDate") ||
    searchParams.has("from") ||
    searchParams.has("to");

  const canClearDateFilter = hasDateInUrl || !isViewingToday;

  const handleRefresh = () => {
    startTransition(() => refreshPageData());
  };

  const handleDateRangeChange = (range: DateRange | undefined) => {
    setDateRange(range);
    const params = new URLSearchParams(searchParams.toString());

    if (range?.from) {
      const fromStr = formatDate(range.from, "yyyy-MM-dd");
      const toStr = range.to ? formatDate(range.to, "yyyy-MM-dd") : fromStr;

      if (fromStr === toStr) {
        params.set("date", fromStr);
        params.delete("startDate");
        params.delete("endDate");
        params.delete("from");
        params.delete("to");
      } else {
        params.set("startDate", fromStr);
        params.set("endDate", toStr);
        params.delete("date");
        params.delete("from");
        params.delete("to");
      }
    } else {
      params.delete("date");
      params.delete("startDate");
      params.delete("endDate");
      params.delete("from");
      params.delete("to");
    }

    startTransition(() => {
      router.push(`/dashboard/payments?${params.toString()}`);
    });
  };

  const clearDateFilter = () => {
    setDateRange(undefined);
    const params = new URLSearchParams(searchParams.toString());
    params.delete("date");
    params.delete("startDate");
    params.delete("endDate");
    params.delete("from");
    params.delete("to");
    startTransition(() => {
      router.push(`/dashboard/payments?${params.toString()}`);
    });
  };

  const rangeDisplaySubtitle = useMemo(() => {
    if (!dateRange?.from) return null;
    const fromText = format(dateRange.from, "MMM dd, yyyy");
    if (!dateRange.to || isSameDay(dateRange.from, dateRange.to)) {
      return `for ${fromText}`;
    }
    return `for ${fromText} – ${format(dateRange.to, "MMM dd, yyyy")}`;
  }, [dateRange]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Summary Statistics */}
      <div
        className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
        data-walkthrough="payments-stats"
      >
        <Card className={cn("transition-all duration-200", isPending && "opacity-75")}>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center">
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
                  Total Revenue
                </p>
                {isPending ? (
                  <Skeleton className="h-7 w-28 mt-1 rounded" />
                ) : (
                  <p className="text-lg sm:text-2xl font-bold truncate">
                    EGP {stats.totalAmount.toLocaleString()}
                  </p>
                )}
              </div>
              <DollarSign className="h-6 w-6 sm:h-8 sm:w-8 text-green-600 flex-shrink-0" />
            </div>
          </CardContent>
        </Card>

        <Card className={cn("transition-all duration-200", isPending && "opacity-75")}>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center">
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
                  Total Payments
                </p>
                {isPending ? (
                  <Skeleton className="h-7 w-28 mt-1 rounded" />
                ) : (
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <p className="text-lg sm:text-2xl font-bold truncate">
                      EGP {stats.grossPayments.toLocaleString()}
                    </p>
                    <span className="text-xs text-muted-foreground">({stats.totalPayments})</span>
                  </div>
                )}
              </div>
              <TrendingUp className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600 flex-shrink-0" />
            </div>
          </CardContent>
        </Card>

        <Card className={cn("transition-all duration-200", isPending && "opacity-75")}>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center">
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
                  Refunds
                </p>
                {isPending ? (
                  <Skeleton className="h-7 w-28 mt-1 rounded" />
                ) : (
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <p className="text-lg sm:text-2xl font-bold truncate text-destructive">
                      EGP {stats.totalRefunds.toLocaleString()}
                    </p>
                    <span className="text-xs text-muted-foreground">({stats.refundCount})</span>
                  </div>
                )}
              </div>
              <RotateCcw className="h-6 w-6 sm:h-8 sm:w-8 text-red-600 flex-shrink-0" />
            </div>
          </CardContent>
        </Card>

        <Card className={cn("transition-all duration-200", isPending && "opacity-75")}>
          <CardContent className="p-4 sm:p-6">
            <div className="flex items-center">
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-medium text-muted-foreground truncate">
                  Cash Outs
                </p>
                {isPending ? (
                  <Skeleton className="h-7 w-28 mt-1 rounded" />
                ) : (
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <p className="text-lg sm:text-2xl font-bold truncate text-orange-600 dark:text-orange-400">
                      EGP {stats.totalCashouts.toLocaleString()}
                    </p>
                    <span className="text-xs text-muted-foreground">({stats.cashoutCount})</span>
                  </div>
                )}
              </div>
              <Banknote className="h-6 w-6 sm:h-8 sm:w-8 text-orange-600 flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payments Table */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <div className="flex flex-col gap-3 sm:gap-4 min-w-0">
            <div className="min-w-0">
              <CardTitle className="text-lg sm:text-xl">Payment Transactions</CardTitle>
              <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-2">
                {isPending ? (
                  <span className="inline-flex items-center gap-1.5 text-primary font-medium animate-pulse">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Updating payments for selected interval...
                  </span>
                ) : (
                  <>
                    <span>{filteredPayments.length} of {payments.length} payments</span>
                    {rangeDisplaySubtitle && (
                      <span className="text-primary font-medium">
                        {rangeDisplaySubtitle}
                      </span>
                    )}
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div
                className="flex items-center gap-2 w-full sm:w-auto min-w-0"
                data-walkthrough="payments-date-filter"
              >
                <PaymentDateRangePicker
                  className="w-full sm:w-[260px]"
                  dateRange={dateRange}
                  onDateRangeChange={handleDateRangeChange}
                  placeholder="Filter by date or period"
                  isLoading={isPending}
                />
                {canClearDateFilter && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearDateFilter}
                    disabled={isPending}
                    className="h-9 w-9 p-0 shrink-0"
                  >
                    <X className="h-4 w-4" />
                    <span className="sr-only">Clear date filter</span>
                  </Button>
                )}
              </div>

              <div
                className="relative w-full sm:min-w-[180px] sm:flex-1 sm:max-w-[240px]"
                data-walkthrough="payments-search-filter"
              >
                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search payments..."
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 w-[calc(50%-0.25rem)] sm:w-auto shrink-0 justify-center"
                    data-walkthrough="payments-type-filter"
                  >
                    <span className="truncate">
                      {selectedType === "all"
                        ? "All Types"
                        : selectedType === "payments"
                          ? "Payments Only"
                          : selectedType === "deductions"
                            ? "Package Deductions"
                            : "Refunds & Cash Outs"}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel>Transaction Type</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setSelectedType("all")}>
                    All Types
                    <Badge variant="outline" className="ml-auto">
                      {payments.length}
                    </Badge>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSelectedType("payments")}>
                    Payments Only
                    <Badge variant="outline" className="ml-auto">
                      {payments.filter((p) => !isOutflow(p) && !isDeducted(p)).length}
                    </Badge>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSelectedType("deductions")}>
                    Package Deductions
                    <Badge variant="outline" className="ml-auto">
                      {payments.filter((p) => isDeducted(p)).length}
                    </Badge>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSelectedType("refunds")}>
                    Refunds & Cash Outs
                    <Badge variant="outline" className="ml-auto">
                      {payments.filter((p) => isOutflow(p)).length}
                    </Badge>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 w-[calc(50%-0.25rem)] sm:w-auto shrink-0 justify-center"
                    data-walkthrough="payments-method-filter"
                  >
                    <span className="truncate">{selectedMethod || "All Methods"}</span>
                    {selectedMethod && (
                      <Badge variant="secondary" className="ml-2 shrink-0">
                        {stats.paymentMethods[selectedMethod]}
                      </Badge>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>Payment Methods</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setSelectedMethod(null)}>
                    All Methods
                    <Badge variant="outline" className="ml-auto">
                      {payments.length}
                    </Badge>
                  </DropdownMenuItem>
                  {Object.entries(stats.paymentMethods).map(
                    ([method, count]) => (
                      <DropdownMenuItem
                        key={method}
                        onClick={() => setSelectedMethod(method)}
                      >
                        {method}
                        <Badge variant="outline" className="ml-auto">
                          {count}
                        </Badge>
                      </DropdownMenuItem>
                    )
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              <div className="flex items-center gap-2 w-full">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefresh}
                  disabled={isPending}
                  className="h-9 flex-1 sm:flex-none"
                >
                  <RefreshCw
                    className={cn(
                      "h-4 w-4 sm:mr-2",
                      isPending && "animate-spin"
                    )}
                  />
                  <span>Refresh</span>
                </Button>

                <CopyPaymentsForSheetButton payments={filteredPayments} disabled={isPending} />

                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 flex-1 sm:flex-none"
                  onClick={() => setExportOpen(true)}
                  disabled={isPending}
                  data-walkthrough="payments-export-btn"
                >
                  <Download className="h-4 w-4 sm:mr-2" />
                  <span>Export</span>
                </Button>

                {isManagement && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 sm:flex-none"
                    onClick={() => setExportNationalIdOpen(true)}
                    disabled={isPending}
                    title="Export package payments linked to users with a National ID"
                  >
                    <Download className="h-4 w-4 sm:mr-2" />
                    <span>National ID Export</span>
                  </Button>
                )}

                {isManagement && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 sm:flex-none"
                    onClick={() => setManagePinOpen(true)}
                    disabled={isPending}
                    title="Set Branch Admin Payments PIN"
                  >
                    <KeyRound className="h-4 w-4 sm:mr-2" />
                    <span>Set PIN</span>
                  </Button>
                )}

                {isBranchAdmin && onLock && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 flex-1 sm:flex-none text-muted-foreground hover:text-foreground"
                    onClick={onLock}
                    disabled={isPending}
                    title="Lock Payments Screen"
                  >
                    <Lock className="h-4 w-4 sm:mr-2" />
                    <span>Lock</span>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardHeader>

        <ExportPaymentsDialog
          open={exportOpen}
          onOpenChange={setExportOpen}
          initialFromDate={dateRange?.from}
          initialToDate={dateRange?.to ?? dateRange?.from}
        />

        {isManagement && (
          <ExportNationalIdPaymentsDialog
            open={exportNationalIdOpen}
            onOpenChange={setExportNationalIdOpen}
            initialFromDate={dateRange?.from}
            initialToDate={dateRange?.to ?? dateRange?.from}
          />
        )}

        {isManagement && (
          <ManagePaymentsPinDialog
            open={managePinOpen}
            onOpenChange={setManagePinOpen}
            selectedLocationId={searchParams.get("locationId")}
          />
        )}

        <CardContent className="p-0 sm:p-6">
          <div className="rounded-md border overflow-hidden" data-walkthrough="payments-table">
            {isPending ? (
              <div className="flex flex-col">
                <div className="flex items-center justify-between p-4 bg-muted/30 border-b">
                  <Skeleton className="h-4 w-20 rounded" />
                  <Skeleton className="h-4 w-28 rounded" />
                  <Skeleton className="h-4 w-24 rounded hidden sm:block" />
                  <Skeleton className="h-4 w-16 rounded hidden md:block" />
                  <Skeleton className="h-4 w-16 rounded" />
                  <Skeleton className="h-4 w-16 rounded" />
                </div>
                <div className="divide-y divide-border/40">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div key={i} className="flex items-center justify-between p-4">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                        <div className="space-y-1">
                          <Skeleton className="h-4 w-28 rounded" />
                          <Skeleton className="h-3 w-20 rounded" />
                        </div>
                      </div>
                      <Skeleton className="h-4 w-24 rounded hidden sm:block" />
                      <Skeleton className="h-4 w-20 rounded hidden md:block" />
                      <Skeleton className="h-5 w-16 rounded-full" />
                      <Skeleton className="h-4 w-16 rounded font-mono" />
                    </div>
                  ))}
                </div>
              </div>
            ) : filteredPayments.length > 0 ? (
              <DataTable
                columns={tableColumns}
                data={filteredPayments}
                isManagement={isManagement}
                canEdit={canEdit}
                canDelete={canDelete}
                onEdit={handleOpenEdit}
                onDelete={handleOpenDelete}
              />
            ) : payments.length > 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Search className="h-12 w-12 text-muted-foreground/50" />
                <h3 className="mt-4 text-lg font-semibold">
                  No payments found
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Try adjusting your search or filters
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={() => {
                    setSearchTerm("");
                    setSelectedMethod(null);
                    setSelectedType("all");
                  }}
                >
                  Clear filters
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <DollarSign className="h-12 w-12 text-muted-foreground/50" />
                <h3 className="mt-4 text-lg font-semibold">No payments yet</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Payment transactions will appear here once they are recorded
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <EditPaymentDialog
        payment={paymentToEdit}
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        onPaymentUpdated={() => refreshPageData()}
      />
      <DeletePaymentDialog
        payment={paymentToDelete}
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onPaymentDeleted={() => refreshPageData()}
      />
    </div>
  );
}
