"use client";

import { formatShadowCoaches } from "@/lib/utils/shadow-coaches";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useCoachApi } from "@/hooks/useCoachApi";
import { useAppSelector } from "@/lib/hooks";
import type { RootState } from "@/lib/store/store";
import { format } from "date-fns";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { PaymentDatePicker } from "@/components/ui/payments/date-picker";
import { cn } from "@/lib/utils";
import {
  Clock,
  Users,
  UserCheck,
  RefreshCw,
  CalendarX,
  MapPin,
  CheckCircle2,
  ClipboardCheck,
  AlertTriangle,
  GraduationCap,
} from "lucide-react";
import { ShadowCoachChecklistModal } from "@/components/coach/ShadowCoachChecklistModal";
import { AssignShadowCoachDialog } from "@/components/coach/AssignShadowCoachDialog";
import { canManageShadowCoaches } from "@/lib/config/roles";
import type { ShadowCoachRefDto } from "@/types/coach.types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { telHref } from "@/lib/utils/phone";
import Link from "@/components/hover-link";
import toast from "react-hot-toast";
import { useCoalescedRefresh } from "@/lib/hooks/use-coalesced-refresh";
import {
  createTmsSocket,
  formatFailedScanToast,
  type FailedScanPayload,
} from "@/lib/socket";
import { CoachScansSkeleton } from "@/components/ui/loading/coach-skeletons";
import { AttendanceContainer } from "@/components/ui/scans/attendance-container";
import {
  ConfirmAttendanceDialog,
  AttendanceConfirmationData,
} from "./ConfirmAttendanceDialog";

// ─── Types ───────────────────────────────────────────────────────────────────

interface CoachScan {
  memberId?: string;
  member: string;
  phone: string;
  time: string;
  method: string;
  status: "SUCCESS" | "FAILED" | "WILL_PAY" | "FOC";
  statusDetail?: string;
  bookingId?: string;
  branchLabel?: string;
  remainingClasses?: number | null;
  totalClasses?: number | null;
}

interface CoachClassScanData {
  scheduledClassId: string;
  classTitle: string;
  category: string;
  startTime: string;
  endTime: string;
  startTimeIso?: string;
  endTimeIso?: string;
  capacity: number;
  bookedCount: number;
  location: string | null;
  coachName?: string;
  coachNames?: string;
  allCoachNames?: string;
  coaches?: { id: string; name: string }[];
  shadowCoaches?: ShadowCoachRefDto[];
  scans: CoachScan[];
  attendanceConfirmation?: AttendanceConfirmationData | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatCategoryLabel(cat: string): string {
  if (cat === "FUNCTIONAL_TRAINING") return "Functional Training";
  if (cat === "STUDIO") return "Studio";
  if (cat === "PRE_POST_NATAL") return "Pre & Post Natal";
  if (cat === "WORKSPACE") return "Workspace";
  return cat.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
}

function formatRemainingSessions(
  scan: Pick<CoachScan, "remainingClasses" | "totalClasses">
): string | null {
  if (scan.remainingClasses === undefined || scan.remainingClasses === null) {
    return null;
  }
  return scan.totalClasses
    ? `${scan.remainingClasses} out of ${scan.totalClasses} remaining`
    : `${scan.remainingClasses} remaining`;
}

function formatTime12h(time: string): string {
  const [hourStr, minuteStr] = time.split(":");
  const hour = parseInt(hourStr, 10);
  const minute = minuteStr ?? "00";
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minute} ${period}`;
}

function isSessionPastHalfway(data: CoachClassScanData, now: number): boolean {
  if (data.startTimeIso && data.endTimeIso) {
    const start = new Date(data.startTimeIso).getTime();
    const end = new Date(data.endTimeIso).getTime();
    const halfway = start + (end - start) / 2;
    return now >= halfway;
  }
  try {
    const [startH, startM] = data.startTime.split(":").map(Number);
    const [endH, endM] = data.endTime.split(":").map(Number);
    const startDate = new Date();
    startDate.setHours(startH, startM, 0, 0);
    const endDate = new Date();
    endDate.setHours(endH, endM, 0, 0);
    const halfway = startDate.getTime() + (endDate.getTime() - startDate.getTime()) / 2;
    return now >= halfway;
  } catch {
    return false;
  }
}

function statusLabel(status: CoachScan["status"]) {
  switch (status) {
    case "SUCCESS":
      return "Checked in";
    case "FAILED":
      return "Failed";
    case "FOC":
      return "FOC";
    default:
      return "Will pay";
  }
}

function statusColor(status: CoachScan["status"]) {
  switch (status) {
    case "SUCCESS":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    case "FAILED":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
    case "FOC":
      return "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400";
    default:
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400";
  }
}

// ─── Class Scan Card ──────────────────────────────────────────────────────────

function ClassScanCard({
  data,
  currentTime,
  onSelect,
  onConfirmAttendance,
  onAssignShadow,
  onOpenChecklist,
}: {
  data: CoachClassScanData;
  currentTime: number;
  onSelect: (scan: CoachScan) => void;
  onConfirmAttendance: (session: CoachClassScanData) => void;
  onAssignShadow: (session: CoachClassScanData) => void;
  onOpenChecklist: (session: CoachClassScanData) => void;
}) {
  const currentCoachName = useAppSelector((state: RootState) => state.coach.name);
  const coachRole = useAppSelector((state: RootState) => state.coach.role);
  const authRole = useAppSelector((state: RootState) => state.auth?.user?.role);
  const isManager = canManageShadowCoaches(coachRole) || canManageShadowCoaches(authRole);
  const displayCoach = data.allCoachNames || data.coachNames || data.coachName || currentCoachName;
  const successCount = data.scans.filter(
    (s) => s.status === "SUCCESS" || s.status === "WILL_PAY" || s.status === "FOC"
  ).length;
  const isHalfway = isSessionPastHalfway(data, currentTime);
  const isConfirmed = Boolean(data.attendanceConfirmation?.confirmed);
  // Recompute live so stale DB hasMissingPlace values don't produce false alerts,
  // while honoring manual discrepancy flags when headcount differs from scans.
  const isUnderAttendance =
    isConfirmed && data.attendanceConfirmation!.confirmedCount < successCount;
  const isOverAttendance =
    isConfirmed && data.attendanceConfirmation!.confirmedCount > successCount;
  const isActuallyMissing =
    isUnderAttendance ||
    (Boolean(data.attendanceConfirmation?.hasMissingPlace) &&
      data.attendanceConfirmation!.confirmedCount < successCount);
  const isActuallyOver =
    isOverAttendance ||
    (Boolean(data.attendanceConfirmation?.hasMissingPlace) &&
      data.attendanceConfirmation!.confirmedCount > successCount);

  return (
    <Card data-walkthrough="coach-class-scan-card" className="w-full">
      <CardHeader className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold">{data.classTitle}</h3>
              {isConfirmed ? (
                isActuallyMissing ? (
                  <Badge
                    variant="outline"
                    className="border-amber-500 text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400 gap-1 text-xs font-normal"
                    title={`Attendance confirmed with missing place (${data.attendanceConfirmation?.confirmedCount} present vs ${successCount} scanned)`}
                  >
                    <AlertTriangle className="h-3 w-3" />
                    Missing Place
                  </Badge>
                ) : isActuallyOver ? (
                  <Badge
                    variant="outline"
                    className="border-amber-500 text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400 gap-1 text-xs font-normal"
                    title={`Attendance confirmed with unscanned attendees (${data.attendanceConfirmation?.confirmedCount} present vs ${successCount} scanned)`}
                  >
                    <AlertTriangle className="h-3 w-3" />
                    Unscanned Attendee
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="border-emerald-500 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400 gap-1 text-xs font-normal"
                    title={`Attendance confirmed (${data.attendanceConfirmation?.confirmedCount} present)`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Confirmed
                  </Badge>
                )
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <Badge variant="outline" className="font-normal text-xs">
                {data.category}
              </Badge>
              {displayCoach && (
                <Badge variant="secondary" className="font-normal text-xs">
                  {displayCoach}
                </Badge>
              )}
              {Boolean(data.shadowCoaches?.length) && (
                <Badge
                  variant="outline"
                  className="font-normal text-xs border-primary/30 text-primary bg-primary/5 flex items-center gap-1"
                >
                  <GraduationCap className="h-3 w-3" />
                  Shadow: {formatShadowCoaches(data.shadowCoaches)}
                </Badge>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              <span>
                {formatTime12h(data.startTime)} – {formatTime12h(data.endTime)}
              </span>
            </div>
            {data.location && (
              <div className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                <span>{data.location}</span>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              <span>{data.bookedCount} / {data.capacity} booked</span>
            </div>
            <div className="flex items-center gap-1">
              <UserCheck className="h-4 w-4" />
              <span>{successCount} checked in</span>
            </div>

            {/* Halfway Attendance Confirmation Button */}
            {isHalfway ? (
              isConfirmed ? (
                <Button
                  size="sm"
                  variant="outline"
                  data-walkthrough="coach-confirm-attendance-btn"
                  className={cn(
                    "h-7 text-xs font-medium gap-1.5 cursor-pointer",
                    isActuallyMissing
                      ? "border-amber-500 text-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-400"
                      : "border-emerald-500 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400"
                  )}
                  onClick={() => onConfirmAttendance(data)}
                  title="Click to view or edit attendance headcount"
                >
                  {isActuallyMissing ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  {data.attendanceConfirmation?.confirmedCount} Confirmed
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="default"
                  data-walkthrough="coach-confirm-attendance-btn"
                  className="h-7 text-xs font-medium gap-1.5 shadow-xs cursor-pointer"
                  onClick={() => onConfirmAttendance(data)}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Confirm Attendance
                </Button>
              )
            ) : null}

            {/* Shadow Coach Targets & Assignment */}
            {Boolean(data.shadowCoaches?.length) && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs font-medium gap-1 cursor-pointer"
                onClick={() => onOpenChecklist(data)}
                title="View shadow coach targets checklist"
              >
                <UserCheck className="h-3.5 w-3.5 text-primary" />
                Targets
              </Button>
            )}
            {isManager && (
              <Button
                size="sm"
                variant={data.shadowCoaches?.length ? "secondary" : "outline"}
                className="h-7 text-xs font-medium gap-1 cursor-pointer border-primary/30"
                onClick={() => onAssignShadow(data)}
                title={data.shadowCoaches?.length ? "Change assigned shadow coach" : "Assign shadow coach to class"}
              >
                <GraduationCap className="h-3.5 w-3.5 text-primary" />
                {data.shadowCoaches?.length ? "Change Shadow" : "Assign Shadow"}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <ScrollArea data-walkthrough="coach-class-scans-table" className="h-[250px] rounded-md border">
          <div className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[35%]">Member</TableHead>
                  <TableHead className="w-[25%]">Phone</TableHead>
                  <TableHead className="w-[25%]">Check-in Time</TableHead>
                  <TableHead className="w-[15%] text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.scans.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-24 text-center text-muted-foreground"
                    >
                      No members checked in yet
                    </TableCell>
                  </TableRow>
                ) : (
                  data.scans.map((scan, i) => (
                    <TableRow
                      key={i}
                      className="cursor-pointer"
                      onClick={() => onSelect(scan)}
                    >
                      <TableCell className="font-medium truncate max-w-0">{scan.member}</TableCell>
                      <TableCell className="text-muted-foreground">{scan.phone}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {format(new Date(scan.time), "hh:mm a")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge className={cn("font-normal", statusColor(scan.status))}>
                          {statusLabel(scan.status)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <ScrollBar orientation="horizontal" />
          <ScrollBar orientation="vertical" />
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function CoachScansMonitor() {
  const coachApi = useCoachApi();
  const hasPtSessions = useAppSelector((state: RootState) => state.coach.hasPtSessions);
  const hasScheduledClasses = useAppSelector((state: RootState) => state.coach.hasScheduledClasses);
  const scansCategories = useAppSelector((state: RootState) => state.coach.scansCategories);
  const token = useAppSelector((state: RootState) => state.coach.token);

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [classes, setClasses] = useState<CoachClassScanData[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const availableCategories = useMemo(() => {
    return Array.from(new Set(classes.map((c) => c.category).filter(Boolean)));
  }, [classes]);

  const filteredClasses = useMemo(() => {
    if (selectedCategory === "ALL") return classes;
    return classes.filter((c) => c.category === selectedCategory);
  }, [classes, selectedCategory]);
  const [ptScans, setPtScans] = useState<CoachScan[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [peek, setPeek] = useState<CoachScan | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(() => Date.now());
  const [confirmingSession, setConfirmingSession] = useState<CoachClassScanData | null>(null);
  const [shadowModalSession, setShadowModalSession] = useState<{
    scheduledClassId: string;
    classTitle?: string;
    shadowCoachName?: string;
  } | null>(null);
  const [assignModalSession, setAssignModalSession] = useState<CoachClassScanData | null>(null);

  // Periodic timer so halfway buttons appear dynamically without manual reload
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const fetchAll = useCallback(async (date: Date) => {
    setLoading(true);
    setError(null);
    try {
      const dateStr = format(date, "yyyy-MM-dd");
      const requests: Promise<any>[] = [
        coachApi.get(`/api/coach/scans?date=${dateStr}`),
      ];
      if (hasPtSessions) {
        requests.push(coachApi.get(`/api/coach/pt-attendance?date=${dateStr}`));
      }
      const [scansRes, ptRes] = await Promise.all(requests);
      setClasses(scansRes.data.data ?? []);
      setPtScans(hasPtSessions && ptRes ? ptRes.data.data ?? [] : []);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.context?.message ||
        "Failed to load scans monitor.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [coachApi, hasPtSessions]);

  // Fetch on mount and date change
  useEffect(() => {
    fetchAll(selectedDate);
  }, [selectedDate, fetchAll]);

  // Real-time: refresh on any scan or attendance event, one reload at a time
  const refreshFromSocket = useCoalescedRefresh(
    useCallback(() => fetchAll(selectedDate), [fetchAll, selectedDate])
  );
  useEffect(() => {
    const socket = createTmsSocket(token);
    const handleRefresh = () => refreshFromSocket();
    const handleFailedScan = (payload: FailedScanPayload) => {
      toast.error(formatFailedScanToast(payload));
      handleRefresh();
    };

    socket.on("SUCCESS-SCAN", handleRefresh);
    socket.on("ATTENDANCE-CONFIRMED", handleRefresh);
    socket.on("FAILED-SCAN", handleFailedScan);

    return () => {
      socket.off("SUCCESS-SCAN", handleRefresh);
      socket.off("ATTENDANCE-CONFIRMED", handleRefresh);
      socket.off("FAILED-SCAN", handleFailedScan);
      socket.disconnect();
    };
  }, [refreshFromSocket, token]);

  const handleDateChange = (date: Date | undefined) => {
    if (date) setSelectedDate(date);
  };

  const isEmpty = !hasPtSessions && classes.length === 0;

  // ── Render ──────────────────────────────────────────────────────────────

  const peekTel = peek ? telHref(peek.phone) : undefined;
  const showInitialSpinner = loading && !hasLoaded;

  return (
    <div className="space-y-4">
      <div
        data-walkthrough="coach-scans-header"
        className="flex flex-wrap items-center justify-end gap-2 border-b pb-3"
      >
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSelectedDate(new Date())}
        >
          Today
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={() => fetchAll(selectedDate)}
          disabled={loading}
          title="Refresh"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
        </Button>
        <PaymentDatePicker
          selectedDate={selectedDate}
          onDateChange={handleDateChange}
        />
      </div>

      {showInitialSpinner ? (
        <CoachScansSkeleton />
      ) : error && isEmpty ? (
        <div className="flex flex-col items-center justify-center py-16 text-destructive">
          <CalendarX className="mb-3 h-10 w-10 opacity-60" />
          <p className="text-sm">{error}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => fetchAll(selectedDate)}
          >
            Try Again
          </Button>
        </div>
      ) : isEmpty ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <CalendarX className="mb-3 h-10 w-10 opacity-50" />
          <p className="text-sm">No scans or classes for this date.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {hasPtSessions && (
            <div className="space-y-3">
              <AttendanceContainer
                title="Today's Clients"
                classScans={ptScans}
                emptyMessage="No PT check-ins yet for this date."
                memberHrefBuilder={(memberId) => `/coach/clients/${memberId}`}
                onSelect={setPeek}
                dataWalkthrough="coach-scans-pt"
                rowWalkthrough="coach-scans-row"
              />
            </div>
          )}

          {(hasScheduledClasses || classes.length > 0 || (scansCategories && scansCategories.length > 0)) && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                  Scheduled Classes
                </h3>
                {availableCategories.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant={selectedCategory === "ALL" ? "default" : "outline"}
                      className="h-7 text-xs rounded-full px-2.5"
                      onClick={() => setSelectedCategory("ALL")}
                    >
                      All ({classes.length})
                    </Button>
                    {availableCategories.map((cat) => {
                      const count = classes.filter((c) => c.category === cat).length;
                      return (
                        <Button
                          key={cat}
                          size="sm"
                          variant={selectedCategory === cat ? "default" : "outline"}
                          className="h-7 text-xs rounded-full px-2.5"
                          onClick={() => setSelectedCategory(cat)}
                        >
                          {formatCategoryLabel(cat)} ({count})
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
              {filteredClasses.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                  {classes.length === 0
                    ? "No scheduled classes for this date."
                    : "No scheduled classes found in this category."}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredClasses.map((cls) => (
                    <ClassScanCard
                      key={cls.scheduledClassId}
                      data={cls}
                      currentTime={currentTime}
                      onSelect={setPeek}
                      onConfirmAttendance={setConfirmingSession}
                      onAssignShadow={setAssignModalSession}
                      onOpenChecklist={(session) =>
                        setShadowModalSession({
                          scheduledClassId: session.scheduledClassId,
                          classTitle: session.classTitle,
                          shadowCoachName: session.shadowCoaches?.[0]?.name,
                        })
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmAttendanceDialog
        session={confirmingSession}
        open={!!confirmingSession}
        onOpenChange={(open) => !open && setConfirmingSession(null)}
        onSuccess={() => fetchAll(selectedDate)}
      />

      <Dialog open={!!peek} onOpenChange={(open) => !open && setPeek(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{peek?.member}</DialogTitle>
            <DialogDescription>
              {peek ? statusLabel(peek.status) : ""}
              {peek ? ` · ${format(new Date(peek.time), "hh:mm a")}` : ""}
            </DialogDescription>
          </DialogHeader>
          {peek && (
            <div className="space-y-3 text-sm">
              {peekTel ? (
                <a href={peekTel} className="text-muted-foreground hover:underline">
                  {peek.phone}
                </a>
              ) : (
                <p className="text-muted-foreground">{peek.phone}</p>
              )}
              {peek.method && (
                <p className="text-muted-foreground">
                  Package: <span className="font-medium text-foreground">{peek.method}</span>
                </p>
              )}
              {formatRemainingSessions(peek) && (
                <p className="text-muted-foreground">
                  Sessions:{" "}
                  <span className="font-medium text-foreground">
                    {formatRemainingSessions(peek)}
                  </span>
                </p>
              )}
              {peek.memberId && (hasPtSessions || hasScheduledClasses) && (
                <Button asChild size="sm">
                  <Link
                    href={`/coach/clients/${peek.memberId}`}
                    onClick={() => setPeek(null)}
                  >
                    View client
                  </Link>
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Shadow Coach Checklist Targets Modal */}
      <ShadowCoachChecklistModal
        scheduledClassId={shadowModalSession?.scheduledClassId ?? null}
        classTitle={shadowModalSession?.classTitle}
        shadowCoachName={shadowModalSession?.shadowCoachName}
        open={Boolean(shadowModalSession)}
        onClose={() => setShadowModalSession(null)}
      />

      {/* Assign / Change Shadow Coach Dialog */}
      {assignModalSession && (
        <AssignShadowCoachDialog
          open={Boolean(assignModalSession)}
          onClose={() => setAssignModalSession(null)}
          scheduledClassId={assignModalSession.scheduledClassId}
          classTitle={assignModalSession.classTitle}
          classCategory={assignModalSession.category}
          startTime={assignModalSession.startTime}
          endTime={assignModalSession.endTime}
          location={assignModalSession.location}
          leadCoachName={assignModalSession.coachName || assignModalSession.coachNames}
          currentShadowCoaches={assignModalSession.shadowCoaches}
          onAssigned={() => fetchAll(selectedDate)}
        />
      )}
    </div>
  );
}
