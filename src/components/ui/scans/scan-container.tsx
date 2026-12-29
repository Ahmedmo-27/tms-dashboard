"use client";
import {
  AddGuestPackage,
  OpenGymDropInDialog,
  OpenGymSubscribeDialog,
  PtDropInButton,
  OpenGymDropInButton,
  PtPricingButton,
} from "@/components/ui/dialogs/lazy";
import {
  ClassContainer,
  ClassContainerProps,
  ClassScan,
} from "./class-container";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { useRouter, useSearchParams } from "next/navigation";
import { formatDate, isToday, isPast, startOfDay } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { PaymentDatePicker } from "../payments/date-picker";
import { AttendanceContainer } from "./attendance-container";
import { fetchClassScans, fetchDayCheckIns, fetchScansMonitorData } from "@/lib/data/scans";
import { refreshPageData } from "@/lib/page-refresh";
import {
  mapOpenGymMethodToSheetLabel,
  mapPtMethodToSheetLabel,
} from "@/lib/utils/copy-class-for-sheet";
import { Class } from "../classes/columns";
import { formatCategory } from "@/lib/utils/catalog";
import {
  createTmsSocket,
  formatFailedScanToast,
  type FailedScanPayload,
  type ScanEventScope,
} from "@/lib/socket";
import { useBranchContext } from "@/lib/hooks/use-branch-context";
import { useScanRefresh, type ScanChanges } from "@/lib/hooks/use-scan-refresh";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, ScanBarcode } from "lucide-react";
import Link from "@/components/hover-link";

function parseDateParam(value: string | null | undefined): Date {
  if (!value) return new Date();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return new Date(`${value.trim()}T00:00:00`);
  }
  return new Date(value);
}

const failedScanToastStyle = {
  duration: 5000,
  style: {
    border: "1px solid #f87171",
    padding: "12px",
    color: "#b91c1c",
  },
  iconTheme: {
    primary: "#b91c1c",
    secondary: "#ffe4e6",
  },
};

type ScanAction = "add-package" | "drop-in" | "subscribe" | "guest" | null;

export function ScanContainer({
  scans: initialScans,
  dailyAttendance: initialDailyAttendance,
  packages,
  classes: _classes = [],
  initialDate,
}: {
  scans: ClassContainerProps[];
  dailyAttendance: { pt: ClassScan[]; openGym: ClassScan[] };
  packages: any;
  classes?: Class[];
  initialDate?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isViewingAllBranches, effectiveLocationId } = useBranchContext();

  const [scans, setScans] = useState(initialScans);
  const [dailyAttendance, setDailyAttendance] = useState(initialDailyAttendance);
  const [socketConnected, setSocketConnected] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(() =>
    parseDateParam(searchParams.get("date") ?? searchParams.get("checkInsDate") ?? initialDate)
  );
  const [action, setAction] = useState<ScanAction>(
    () => (searchParams.get("action") as ScanAction) ?? null
  );

  useEffect(() => {
    setScans(initialScans);
    setDailyAttendance(initialDailyAttendance);
  }, [initialScans, initialDailyAttendance]);

  useEffect(() => {
    const nextAction = searchParams.get("action") as ScanAction;
    if (nextAction) {
      setAction(nextAction);
      const params = new URLSearchParams(searchParams.toString());
      params.delete("action");
      const query = params.toString();
      router.replace(
        query ? `/dashboard/scans-monitor?${query}` : "/dashboard/scans-monitor"
      );
    }
  }, [router, searchParams]);

  const locationId = searchParams.get("locationId") || undefined;

  const fetchAll = useCallback(async (date: Date, silent = false) => {
    try {
      const data = await fetchScansMonitorData(date, date, locationId);
      setScans(data.scans);
      setDailyAttendance(data.dailyAttendance);
    } catch {
      if (!silent) {
        toast.error("Failed to refresh scans.");
      }
    }
  }, [locationId]);

  const handleDateChange = (date: Date | undefined) => {
    if (!date) return;
    setSelectedDate(date);
    const dateStr = formatInTimeZone(date, "Africa/Cairo", "yyyy-MM-dd");
    const params = new URLSearchParams(searchParams.toString());
    params.set("date", dateStr);
    params.delete("checkInsDate");
    window.history.replaceState(
      null,
      "",
      `/dashboard/scans-monitor?${params.toString()}`
    );
    // The page reloads itself when the address changes.
  };

  const latest = useRef({ scans, selectedDate });
  useEffect(() => {
    latest.current = { scans, selectedDate };
  }, [scans, selectedDate]);

  const reloadChanges = useCallback(
    async ({ all, checkIns, scids }: ScanChanges) => {
      const date = selectedDate;
      if (all) return fetchAll(date, true);
      try {
        const [day, ...classes] = await Promise.all([
          checkIns ? fetchDayCheckIns(date, locationId) : null,
          ...scids.map((scid) => fetchClassScans(scid, date, locationId)),
        ]);
        // The user moved to another day meanwhile; that day has its own data.
        if (latest.current.selectedDate !== date) return;
        if (day) setDailyAttendance(day);
        const updated = new Map(
          classes.flatMap((row) => (row?.classData._id ? [[row.classData._id, row] as const] : []))
        );
        const shown = new Set(latest.current.scans.map((row) => row.classData._id));
        // A class added since the page loaded: only a full reload can place it.
        if ([...updated.keys()].some((id) => !shown.has(id))) return fetchAll(date, true);
        if (updated.size > 0) {
          setScans((rows) => rows.map((row) => updated.get(row.classData._id ?? "") ?? row));
        }
      } catch {
        await fetchAll(date, true);
      }
    },
    [fetchAll, selectedDate, locationId]
  );

  // Every scan in any branch emits an event, and at class start they come in bursts.
  const refreshFromSocket = useScanRefresh(
    reloadChanges,
    isViewingAllBranches ? undefined : effectiveLocationId
  );

  useEffect(() => {
    const socket = createTmsSocket();

    const handleRefresh = (event?: ScanEventScope) => refreshFromSocket(event);
    let wasDisconnected = false;

    const handleFailedScan = (payload: FailedScanPayload) => {
      toast.error(formatFailedScanToast(payload), failedScanToastStyle);
      handleRefresh(payload);
    };

    const handleConnect = () => {
      setSocketConnected(true);
      // Scans during an outage sent no event to this tab.
      if (wasDisconnected) refreshFromSocket();
      wasDisconnected = false;
    };
    const handleDisconnect = () => {
      wasDisconnected = true;
      setSocketConnected(false);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("SUCCESS-SCAN", handleRefresh);
    socket.on("ATTENDANCE-CONFIRMED", handleRefresh);
    socket.on("FAILED-SCAN", handleFailedScan);

    if (socket.connected) {
      setSocketConnected(true);
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("SUCCESS-SCAN", handleRefresh);
      socket.off("ATTENDANCE-CONFIRMED", handleRefresh);
      socket.off("FAILED-SCAN", handleFailedScan);
      socket.disconnect();
      setSocketConnected(false);
    };
  }, [refreshFromSocket]);

  const viewingToday = isToday(selectedDate);
  const viewingPast = isPast(startOfDay(selectedDate)) && !viewingToday;
  const allDayClasses = scans.map((s) => s.classData);

  const isSuccessScan = (scan: ClassScan) =>
    scan.status === "SUCCESS" || scan.status === "WILL_PAY" || scan.status === "FOC";
  const isFailedScan = (scan: ClassScan) => scan.status === "FAILED";

  const classSuccessfulScans = scans.reduce(
    (acc, curr) =>
      acc + (curr.classScans?.filter(isSuccessScan).length || 0),
    0
  );

  const categorySuccessfulScans = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of scans) {
      const rawCategory = item.classData?.category || "OTHER";
      const successful =
        item.classScans?.filter(isSuccessScan).length || 0;
      counts[rawCategory] = (counts[rawCategory] || 0) + successful;
    }
    return Object.entries(counts).sort(([a], [b]) => a.localeCompare(b));
  }, [scans]);
  const ptSuccessfulScans =
    dailyAttendance.pt?.filter(isSuccessScan).length || 0;
  const openGymSuccessfulScans =
    dailyAttendance.openGym?.filter(isSuccessScan).length || 0;
  const totalSuccessfulScans =
    classSuccessfulScans + ptSuccessfulScans + openGymSuccessfulScans;

  const classFailedScans = scans.reduce(
    (acc, curr) =>
      acc + (curr.classScans?.filter(isFailedScan).length || 0),
    0
  );
  const ptFailedScans =
    dailyAttendance.pt?.filter(isFailedScan).length || 0;
  const openGymFailedScans =
    dailyAttendance.openGym?.filter(isFailedScan).length || 0;
  const totalFailedScans =
    classFailedScans + ptFailedScans + openGymFailedScans;

  return (
    <div className="p-4 sm:p-5 space-y-5">
      <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-xl font-semibold sm:text-2xl">Today</h1>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Check-ins and classes for{" "}
              {formatDate(selectedDate, "EEE d MMM")}
            </p>
          </div>
          <span
            data-walkthrough="scans-live-badge"
            className={`text-xs font-normal px-2 py-1 rounded-full ${
              socketConnected
                ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400"
            }`}
            title={
              socketConnected
                ? "Live scan updates connected"
                : "Live scan updates disconnected — error toasts may not appear"
            }
          >
            {socketConnected ? "Live" : "Offline"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div data-walkthrough="scans-date-picker">
            <PaymentDatePicker
              selectedDate={selectedDate}
              onDateChange={handleDateChange}
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" data-walkthrough="scans-quick-actions">
                Quick actions
                <ChevronDown className="ml-1 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setAction("add-package")}>
                Add package
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setAction("drop-in")}>
                Open gym drop-in
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setAction("subscribe")}>
                Subscribe to open gym
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setAction("guest")}>
                Guest package
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Disclaimer at the top of the scans monitor */}
      <div
        data-walkthrough="scans-total-disclaimer"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3.5 sm:px-4 text-card-foreground shadow-2xs"
      >
        <div className="flex items-start sm:items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ScanBarcode className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-foreground">
                Total Scans:
              </span>
              <span className="inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground px-2.5 py-0.5 text-xs font-bold">
                {totalSuccessfulScans}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Disclaimer: Total scans shows the complete count of successful scans of the day ({viewingToday ? "today" : formatDate(selectedDate, "EEE d MMM yyyy")}).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:justify-end">
          <span className="rounded-md bg-background/80 px-2.5 py-1 border shadow-2xs">
            Classes: <strong className="text-foreground">{classSuccessfulScans}</strong>
          </span>
          {categorySuccessfulScans.map(([cat, count]) => (
            <span
              key={cat}
              className="rounded-md bg-primary/10 text-primary px-2.5 py-1 border border-primary/20 shadow-2xs"
            >
              {formatCategory(cat)}: <strong className="text-foreground">{count}</strong>
            </span>
          ))}
          <span className="rounded-md bg-background/80 px-2.5 py-1 border shadow-2xs">
            Personal Training: <strong className="text-foreground">{ptSuccessfulScans}</strong>
          </span>
          <span className="rounded-md bg-background/80 px-2.5 py-1 border shadow-2xs">
            Open Gym: <strong className="text-foreground">{openGymSuccessfulScans}</strong>
          </span>
          {totalFailedScans > 0 && (
            <span className="rounded-md bg-destructive/10 text-destructive px-2.5 py-1 border border-destructive/20 shadow-2xs">
              Failed (excluded): <strong>{totalFailedScans}</strong>
            </span>
          )}
        </div>
      </div>

      <OpenGymSubscribeDialog
        packages={packages}
        hideTrigger
        mode="all"
        open={action === "add-package"}
        onOpenChange={(next) => setAction(next ? "add-package" : null)}
      />
      <OpenGymDropInDialog
        hideTrigger
        open={action === "drop-in"}
        onOpenChange={(next) => setAction(next ? "drop-in" : null)}
      />
      <OpenGymSubscribeDialog
        packages={packages}
        hideTrigger
        open={action === "subscribe"}
        onOpenChange={(next) => setAction(next ? "subscribe" : null)}
      />
      <AddGuestPackage
        packages={packages}
        hideTrigger
        open={action === "guest"}
        onOpenChange={(next) => setAction(next ? "guest" : null)}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 justify-center gap-4">
        <div data-walkthrough="scan-attendance-pt">
          <AttendanceContainer
            title="Personal Training"
            classScans={dailyAttendance.pt}
            availableClasses={allDayClasses}
            showBranch={isViewingAllBranches}
            sheetCopy={{ mapMethod: mapPtMethodToSheetLabel }}
            onRefresh={refreshPageData}
            headerActions={
              <div className="flex items-center gap-1.5">
                <PtPricingButton
                  triggerLabel="Pricing"
                  variant="outline"
                  size="sm"
                  triggerClassName="min-h-[36px] text-xs px-2.5"
                />
                <PtDropInButton
                  triggerLabel="Add drop-in"
                  triggerClassName="min-h-[36px]"
                  onSuccess={refreshPageData}
                />
              </div>
            }
          />
        </div>
        <div data-walkthrough="scan-attendance-opengym">
          <AttendanceContainer
            title="Open Gym"
            classScans={dailyAttendance.openGym}
            availableClasses={allDayClasses}
            showBranch={isViewingAllBranches}
            sheetCopy={{ mapMethod: mapOpenGymMethodToSheetLabel }}
            onRefresh={refreshPageData}
            headerActions={
              <OpenGymDropInButton
                triggerLabel="Add drop-in"
                triggerClassName="min-h-[36px]"
              />
            }
          />
        </div>
      </div>

      <div className="flex flex-row items-end justify-between border-b pb-3" data-walkthrough="scans-upcoming-classes">
        <div>
          <h2 className="text-xl font-semibold">Upcoming classes</h2>
          <p className="text-xs text-muted-foreground">
            {scans.length} class{scans.length === 1 ? "" : "es"} this day
          </p>
        </div>
      </div>

      {scans.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          {viewingPast
            ? "No classes were scheduled for this day."
            : "No classes scheduled for this day."}{" "}
          <Link href="/dashboard/schedule" className="text-primary underline">
            Open Schedule
          </Link>{" "}
          to add one.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 justify-center gap-4">
          {scans.map((scan, index) => (
            <ClassContainer
              key={scan.classData._id ?? index}
              classData={scan.classData}
              classScans={scan.classScans}
              availableClasses={allDayClasses}
              showBranch={isViewingAllBranches}
              onRefresh={refreshPageData}
            />
          ))}
        </div>
      )}
    </div>
  );
}
