"use client";

import { formatShadowCoaches } from "@/lib/utils/shadow-coaches";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useCoachApi } from "@/hooks/useCoachApi";
import { getCoachToday } from "@/lib/data/coach-portal";
import type { TodaySummaryDto, SessionDto } from "@/types/coach.types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Calendar,
  Clock,
  Loader2,
  ScanLine,
  Ticket,
  Users,
  AlertTriangle,
  ChevronRight,
  UserCheck,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { setSchedule } from "@/lib/store/features/coachSlice";
import { SessionClientsModal } from "@/components/coach/SessionClientsModal";
import { ShadowCoachChecklistModal } from "@/components/coach/ShadowCoachChecklistModal";
import { ShadowCoachDashboardTracker } from "@/components/coach/ShadowCoachDashboardTracker";
import { PtShadowLogModal } from "@/components/coach/PtShadowLogModal";
import { isShadowCoachRole } from "@/lib/config/roles";
import { CoachTodaySkeleton } from "@/components/ui/loading/coach-skeletons";
import { startOfWeek, format } from "date-fns";

function formatTime12h(time: string): string {
  const [hourStr, minuteStr] = time.split(":");
  const hour = parseInt(hourStr, 10);
  const minute = minuteStr ?? "00";
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minute} ${period}`;
}

export function CoachToday() {
  const coachApi = useCoachApi();
  const dispatch = useAppDispatch();
  const hasPtSessions = useAppSelector((s) => s.coach.hasPtSessions);
  const hasScheduledClasses = useAppSelector((s) => s.coach.hasScheduledClasses);
  const schedule = useAppSelector((s) => s.coach.schedule);
  const role = useAppSelector((s) => s.coach.role);
  const isShadowCoach = isShadowCoachRole(role);

  const [data, setData] = useState<TodaySummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [selectedSession, setSelectedSession] = useState<SessionDto | null>(null);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);
  const [shadowModalSession, setShadowModalSession] = useState<{
    scheduledClassId: string;
    classTitle?: string;
    shadowCoachName?: string;
  } | null>(null);
  const [ptShadowModalOpen, setPtShadowModalOpen] = useState(false);

  const handleOpenRoster = async (
    scheduledClassId: string,
    classTitle: string,
    category: string,
    startTime: string,
    endTime: string,
    capacity: number,
    bookedCount: number
  ) => {
    // 1. Check if session exists in memory schedule
    if (schedule?.days) {
      for (const day of schedule.days) {
        const found = day.sessions.find((s: SessionDto) => s.scheduledClassId === scheduledClassId);
        if (found) {
          setSelectedSession(found);
          return;
        }
      }
    }

    // 2. Otherwise load current week schedule
    setLoadingSessionId(scheduledClassId);
    try {
      const mondayISO = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");
      const res = await coachApi.get(`/api/coach/schedule?weekStart=${mondayISO}`);
      const schedData = res.data.data;
      if (schedData) {
        dispatch(setSchedule(schedData));
        for (const day of schedData.days ?? []) {
          const found = day.sessions.find((s: any) => s.scheduledClassId === scheduledClassId);
          if (found) {
            setSelectedSession(found);
            return;
          }
        }
      }
      setSelectedSession({
        scheduledClassId,
        classTitle,
        category,
        startTime,
        endTime,
        capacity,
        bookedCount,
        location: null,
        clients: [],
      });
    } catch {
      setSelectedSession({
        scheduledClassId,
        classTitle,
        category,
        startTime,
        endTime,
        capacity,
        bookedCount,
        location: null,
        clients: [],
      });
    } finally {
      setLoadingSessionId(null);
    }
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        setData(await getCoachToday(coachApi));
      } catch (err: any) {
        const msg = err?.response?.data?.message || err?.context?.message || err?.message || "Could not load today’s summary.";
        setError(msg.includes("status code") ? "Could not load today's summary. Please try again." : msg);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [coachApi, reloadKey]);

  if (loading) {
    return <CoachTodaySkeleton />;
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
        <p className="text-sm">{error ?? "Nothing to show yet."}</p>
        <Button variant="outline" size="sm" onClick={() => setReloadKey(k => k + 1)}>
          Try again
        </Button>
      </div>
    );
  }

  const next = data.nextSession;
  const scanTotal =
    data.scans.successCount + data.scans.failedCount + data.scans.willPayCount;

  return (
    <div className="space-y-4">
      {isShadowCoach && <ShadowCoachDashboardTracker />}

      {!isShadowCoach && hasPtSessions && (
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 text-xs gap-1.5"
            onClick={() => setPtShadowModalOpen(true)}
          >
            <Clock className="h-3.5 w-3.5" />
            Log PT Shadow Hours
          </Button>
        </div>
      )}

      <PtShadowLogModal
        open={ptShadowModalOpen}
        onClose={() => setPtShadowModalOpen(false)}
      />

      <Card data-walkthrough="coach-today-next">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Next session</CardTitle>
        </CardHeader>
        <CardContent>
          {next ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{next.classTitle}</p>
                <p className="text-sm text-muted-foreground">
                  {next.date} · {formatTime12h(next.startTime)} –{" "}
                  {formatTime12h(next.endTime)}
                  {(next.coachName || next.coachNames) && (
                    <span> · {next.coachName || next.coachNames}</span>
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {next.bookedCount} / {next.capacity} booked
                </p>
                {Boolean(next.shadowCoaches?.length) && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-0.5 text-xs text-primary font-medium">
                    <UserCheck className="h-3 w-3" />
                    <span>Shadow: {formatShadowCoaches(next.shadowCoaches)}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                {Boolean(next.shadowCoaches?.length) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShadowModalSession({
                        scheduledClassId: next.scheduledClassId,
                        classTitle: next.classTitle,
                        shadowCoachName: next.shadowCoaches?.[0]?.name,
                      });
                    }}
                  >
                    <UserCheck className="mr-1.5 h-3.5 w-3.5 text-primary" />
                    Shadow Targets
                  </Button>
                )}
                <Button asChild size="sm">
                  <Link href="/coach/schedule">Open schedule</Link>
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No upcoming sessions this week.
              {hasScheduledClasses
                ? " Check the schedule for later weeks."
                : ""}
            </p>
          )}
        </CardContent>
      </Card>

      {(hasScheduledClasses || (data.todaySessions && data.todaySessions.length > 0)) && (
        <Card data-walkthrough="coach-today-classes">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4" />
              Today’s classes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.todaySessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No classes on the board today.
              </p>
            ) : (
              data.todaySessions.map((s) => (
                <div
                  key={s.scheduledClassId}
                  onClick={() =>
                    handleOpenRoster(
                      s.scheduledClassId,
                      s.classTitle,
                      s.category,
                      s.startTime,
                      s.endTime,
                      s.capacity,
                      s.bookedCount
                    )
                  }
                  className="group flex items-center justify-between rounded-lg border px-3 py-2 transition-colors hover:bg-muted/60 cursor-pointer"
                  title="Click to view enrolled clients roster"
                >
                  <div>
                    <p className="text-sm font-medium flex items-center gap-1.5 group-hover:text-primary transition-colors">
                      {s.classTitle}
                      {loadingSessionId === s.scheduledClassId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground" />
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <Clock className="mr-1 inline h-3 w-3" />
                      {formatTime12h(s.startTime)} – {formatTime12h(s.endTime)}
                      {(s.coachName || s.coachNames) && (
                        <span> · {s.coachName || s.coachNames}</span>
                      )}
                    </p>
                    {Boolean(s.shadowCoaches?.length) && (
                      <p className="text-xs text-primary font-medium mt-0.5">
                        Shadow: {formatShadowCoaches(s.shadowCoaches)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {Boolean(s.shadowCoaches?.length) && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShadowModalSession({
                            scheduledClassId: s.scheduledClassId,
                            classTitle: s.classTitle,
                            shadowCoachName: s.shadowCoaches?.[0]?.name,
                          });
                        }}
                      >
                        <UserCheck className="mr-1 h-3 w-3 text-primary" />
                        Targets
                      </Button>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {s.bookedCount}/{s.capacity}
                    </span>
                    <Users className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {(hasScheduledClasses || hasPtSessions) && !isShadowCoach && (
          <Card data-walkthrough="coach-today-scans">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ScanLine className="h-4 w-4" />
                Scans Monitor
              </CardTitle>
            </CardHeader>
            <CardContent>
              {scanTotal === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No check-ins yet today.
                </p>
              ) : (
                <div className="space-y-1 text-sm">
                  <p>{data.scans.successCount} checked in</p>
                  {data.scans.failedCount > 0 && (
                    <p className="text-destructive">
                      {data.scans.failedCount} failed
                    </p>
                  )}
                  {data.scans.willPayCount > 0 && (
                    <p>{data.scans.willPayCount} will pay</p>
                  )}
                </div>
              )}
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link href="/coach/scans">Open scans monitor</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <Card data-walkthrough="coach-today-tickets">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Ticket className="h-4 w-4" />
              Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">
              {data.tickets.openCount === 0
                ? "No open requests."
                : `${data.tickets.openCount} open request${
                    data.tickets.openCount === 1 ? "" : "s"
                  }.`}
            </p>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link href="/coach/tickets">View tickets</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {hasPtSessions && (
        <Card data-walkthrough="coach-today-pt-alerts">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4" />
              PT attention
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.ptAlerts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No packages expiring soon or low on remaining classes.
              </p>
            ) : (
              <div className="space-y-2">
                {data.ptAlerts.map((alert) => (
                  <Link
                    key={`${alert.memberId}-${alert.packageName}`}
                    href={`/coach/clients/${alert.memberId}`}
                    className="flex items-center justify-between rounded-lg border px-3 py-2 hover:bg-muted/50"
                  >
                    <div>
                      <p className="text-sm font-medium">{alert.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {alert.packageName} ·{" "}
                        {alert.totalClasses
                          ? `${alert.remainingClasses} out of ${alert.totalClasses} remaining`
                          : `${alert.remainingClasses} remaining`}{" "}
                        · {alert.daysUntilExpiry}d
                      </p>
                    </div>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {selectedSession && (
        <SessionClientsModal
          session={selectedSession}
          onClose={() => setSelectedSession(null)}
        />
      )}

      <ShadowCoachChecklistModal
        scheduledClassId={shadowModalSession?.scheduledClassId ?? null}
        classTitle={shadowModalSession?.classTitle}
        shadowCoachName={shadowModalSession?.shadowCoachName}
        open={Boolean(shadowModalSession)}
        onClose={() => setShadowModalSession(null)}
      />
    </div>
  );
}
