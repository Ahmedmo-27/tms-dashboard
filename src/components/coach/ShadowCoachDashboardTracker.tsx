"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useCoachApi } from "@/hooks/useCoachApi";
import { getMyShadowChecklist } from "@/lib/data/coach-portal";
import type { MyShadowChecklistDto } from "@/types/coach.types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  GraduationCap,
  CheckCircle2,
  Clock,
  UserCheck,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Loader2,
  Calendar,
  Check,
  Info,
  ShieldCheck,
  Flame,
  MapPin,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface ShadowCoachDashboardTrackerProps {
  className?: string;
  isStandalonePage?: boolean;
}

export function ShadowCoachDashboardTracker({
  className,
  isStandalonePage = false,
}: ShadowCoachDashboardTrackerProps) {
  const router = useRouter();
  const coachApi = useCoachApi();
  const [data, setData] = useState<MyShadowChecklistDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("p1");

  const fetchChecklist = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const checklist = await getMyShadowChecklist(coachApi);
        setData(checklist);
        if (checklist?.currentPhase) {
          setActiveTab(`p${checklist.currentPhase}`);
        }
      } catch (err: any) {
        console.error("Failed to load shadow coach checklist", err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [coachApi]
  );

  useEffect(() => {
    fetchChecklist();
  }, [fetchChecklist]);

  if (loading) {
    return (
      <Card className={cn("p-6", className)}>
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <p className="text-sm">Loading your shadow training checklist...</p>
        </div>
      </Card>
    );
  }

  if (!data) {
    return null;
  }

  const currentPhase = data.currentPhase || 1;
  const trackingMode = data.trackingMode || "checklist";
  const categoryLabel = data.shadowCategoryLabel || "Functional Training";
  const isAllComplete = data.isAllComplete;
  const isGraduated = data.status === "graduated";
  const isCompletedPendingReview = data.status === "completed_pending_review";

  if (trackingMode === "pt_hours") {
    const ptLogs = data.ptLogs || [];
    return (
      <div className={cn("space-y-4", className)}>
        <Card className="border-l-4 border-l-primary overflow-hidden shadow-xs">
          <CardHeader className="pb-3 bg-muted/20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="p-1.5 bg-primary/10 rounded-md text-primary">
                    <Clock className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg md:text-xl font-bold">
                    PT Shadow Coaching Tracker
                  </CardTitle>
                  <Badge variant="outline" className="text-xs font-semibold">
                    {categoryLabel}
                  </Badge>
                  {isGraduated && (
                    <Badge className="bg-emerald-600 text-white text-xs gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Promoted to Coach
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-xs">
                  Hours logged by PT coaches for sessions you shadowed, including which client you shadowed with.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchChecklist(true)}
                disabled={refreshing || loading}
                className="gap-1.5 text-xs h-8 shrink-0 self-start md:self-auto"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
                Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg border bg-muted/30 p-3.5">
                <p className="text-xs text-muted-foreground">Total Hours Shadow Coached</p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {data.totalPtHours ?? 0} hrs
                </p>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3.5">
                <p className="text-xs text-muted-foreground">Total PT Sessions Shadowed</p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {data.totalPtSessions ?? ptLogs.length} sessions
                </p>
              </div>
            </div>

            {ptLogs.length === 0 ? (
              <div className="border border-dashed rounded-lg p-8 text-center bg-muted/10 text-xs text-muted-foreground space-y-1.5">
                <Clock className="h-6 w-6 text-muted-foreground/60 mx-auto" />
                <p className="font-medium text-foreground">No PT shadow hours logged yet</p>
                <p className="text-[11px] max-w-md mx-auto">
                  When you shadow a PT coach during a client session, they will log your hours and client details here.
                </p>
              </div>
            ) : (
              <div className="divide-y rounded-lg border">
                {ptLogs.map((log) => (
                  <div
                    key={log._id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-foreground">
                          Client: {log.clientName}
                        </span>
                        <Badge variant="secondary" className="text-[11px]">
                          {log.hours} hrs
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                        <span>
                          PT Coach: <strong className="text-foreground">{log.leadCoachName}</strong>
                        </span>
                        <span>• {format(new Date(log.sessionDate), "EEE, MMM d, yyyy")}</span>
                      </div>
                      {log.notes && (
                        <p className="text-[11px] text-muted-foreground italic">"{log.notes}"</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (trackingMode === "attendance") {
    return (
      <div className={cn("space-y-4", className)}>
        <Card className="border-l-4 border-l-primary overflow-hidden shadow-xs">
          <CardHeader className="pb-3 bg-muted/20">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="p-1.5 bg-primary/10 rounded-md text-primary">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg md:text-xl font-bold">
                    {categoryLabel} Shadow Tracker
                  </CardTitle>
                  <Badge variant="outline" className="text-xs font-semibold">
                    {categoryLabel}
                  </Badge>
                  {isGraduated && (
                    <Badge className="bg-emerald-600 text-white text-xs gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Promoted to Coach
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-xs">
                  Tracks the classes you have shadow coached. Lead coaches confirm your attendance after each session.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchChecklist(true)}
                disabled={refreshing || loading}
                className="gap-1.5 text-xs h-8 shrink-0 self-start md:self-auto"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
                Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="rounded-lg border bg-muted/30 p-3.5 max-w-xs">
              <p className="text-xs text-muted-foreground">Classes Shadow Coached</p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {data.attendedClassesCount ?? 0} classes
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs border overflow-hidden">
          <CardHeader className="pb-3 bg-muted/20 flex flex-row items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-primary/10 rounded-md text-primary">
                  <Calendar className="h-4 w-4" />
                </div>
                <CardTitle className="text-base font-semibold">
                  My Assigned Shadow Classes
                </CardTitle>
                {data.assignedClasses && data.assignedClasses.length > 0 && (
                  <Badge variant="secondary" className="text-xs px-2 py-0">
                    {data.assignedClasses.length} assigned
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs">
                Studio classes where you are assigned to shadow lead coaches.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="text-xs gap-1.5"
              onClick={() => router.push("/coach/schedule")}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>View Full Schedule</span>
            </Button>
          </CardHeader>
          <CardContent className="pt-4">
            {!data.assignedClasses || data.assignedClasses.length === 0 ? (
              <div className="border border-dashed rounded-lg p-6 text-center bg-muted/10 text-xs text-muted-foreground space-y-1.5">
                <Calendar className="h-6 w-6 text-muted-foreground/60 mx-auto" />
                <p className="font-medium text-foreground">No shadow classes assigned</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {data.assignedClasses.map((cls) => {
                  const startDate = new Date(cls.startTime);
                  const endDate = new Date(cls.endTime);
                  return (
                    <div
                      key={cls.scheduledClassId}
                      className="p-3.5 rounded-lg border bg-card text-xs space-y-2 border-l-4 border-l-primary shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-semibold text-foreground text-sm line-clamp-1">
                          {cls.classTitle}
                        </h4>
                        {cls.shadowAttendanceConfirmed ? (
                          <Badge className="bg-emerald-600 text-white text-[10px] shrink-0">
                            Attended
                          </Badge>
                        ) : cls.status === "today" ? (
                          <Badge variant="outline" className="text-[10px] shrink-0 border-amber-500/40 text-amber-500 bg-amber-500/10 font-semibold">
                            Today
                          </Badge>
                        ) : cls.status === "completed" ? (
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            Pending Confirmation
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] shrink-0 border-primary/30 text-primary bg-primary/5">
                            Upcoming
                          </Badge>
                        )}
                      </div>
                      <div className="space-y-1 text-muted-foreground text-[11px]">
                        <div className="flex items-center gap-1.5 text-foreground font-medium">
                          <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span>{format(startDate, "EEE, MMM d, yyyy")}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span>
                            {format(startDate, "hh:mm a")} – {format(endDate, "hh:mm a")}
                          </span>
                        </div>
                        {cls.location && (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <span className="truncate">{cls.location}</span>
                          </div>
                        )}
                        {cls.leadCoaches && (
                          <div className="flex items-center gap-1.5 pt-0.5">
                            <UserCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            <span>Lead Coach: <strong className="text-foreground">{cls.leadCoaches}</strong></span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Assigned Shadow Classes Card */}
      <Card className="shadow-xs border overflow-hidden">
        <CardHeader className="pb-3 bg-muted/20 flex flex-row items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-primary/10 rounded-md text-primary">
                <Calendar className="h-4 w-4" />
              </div>
              <CardTitle className="text-base font-semibold">
                My Assigned Shadow Classes
              </CardTitle>
              {data.assignedClasses && data.assignedClasses.length > 0 && (
                <Badge variant="secondary" className="text-xs px-2 py-0">
                  {data.assignedClasses.length} assigned
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              Schedule sessions where you are assigned to shadow lead coaches.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="text-xs gap-1.5"
            onClick={() => router.push("/coach/schedule")}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>View Full Schedule</span>
          </Button>
        </CardHeader>
        <CardContent className="pt-4">
          {!data.assignedClasses || data.assignedClasses.length === 0 ? (
            <div className="border border-dashed rounded-lg p-6 text-center bg-muted/10 text-xs text-muted-foreground space-y-1.5">
              <Calendar className="h-6 w-6 text-muted-foreground/60 mx-auto" />
              <p className="font-medium text-foreground">No shadow classes assigned</p>
              <p className="text-[11px] max-w-md mx-auto">
                Your managing coach will assign you to schedule sessions so lead coaches can observe and evaluate your practical competencies.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.assignedClasses.map((cls) => {
                const startDate = new Date(cls.startTime);
                const endDate = new Date(cls.endTime);
                return (
                  <div
                    key={cls.scheduledClassId}
                    className="p-3.5 rounded-lg border bg-card hover:bg-muted/20 transition-all text-xs space-y-2 border-l-4 border-l-primary shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-semibold text-foreground text-sm line-clamp-1">
                        {cls.classTitle}
                      </h4>
                      {cls.status === "today" ? (
                        <Badge variant="outline" className="text-[10px] shrink-0 border-amber-500/40 text-amber-500 bg-amber-500/10 font-semibold">
                          Today
                        </Badge>
                      ) : cls.status === "completed" ? (
                        <Badge variant="outline" className="text-[10px] shrink-0 border-muted-foreground/30 text-muted-foreground bg-muted/20">
                          Completed
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] shrink-0 border-primary/30 text-primary bg-primary/5">
                          Upcoming
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1 text-muted-foreground text-[11px]">
                      <div className="flex items-center gap-1.5 text-foreground font-medium">
                        <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                        <span>{format(startDate, "EEE, MMM d, yyyy")}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span>
                          {format(startDate, "hh:mm a")} – {format(endDate, "hh:mm a")}
                        </span>
                      </div>
                      {cls.location && (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span className="truncate">{cls.location}</span>
                        </div>
                      )}
                      {cls.leadCoaches && (
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <UserCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>Lead Coach: <strong className="text-foreground">{cls.leadCoaches}</strong></span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Hero Banner Card */}
      <Card className="border-l-4 border-l-primary overflow-hidden shadow-xs">
        <CardHeader className="pb-3 bg-muted/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <div className="p-1.5 bg-primary/10 rounded-md text-primary">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <CardTitle className="text-lg md:text-xl font-bold">
                  Shadow Coach Training Tracker
                </CardTitle>

                {/* Phase Badge */}
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs font-semibold px-2 py-0.5",
                    currentPhase === 1 && "border-blue-300 text-blue-700 bg-blue-50 dark:bg-blue-950/40",
                    currentPhase === 2 && "border-amber-300 text-amber-700 bg-amber-50 dark:bg-amber-950/40",
                    currentPhase === 3 && "border-purple-300 text-purple-700 bg-purple-50 dark:bg-purple-950/40"
                  )}
                >
                  Phase {currentPhase}/3: {data.phaseLabel}
                </Badge>

                {/* Completion Status Badge */}
                {isGraduated ? (
                  <Badge className="bg-emerald-600 text-white text-xs gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Promoted to Coach
                  </Badge>
                ) : isCompletedPendingReview ? (
                  <Badge className="bg-emerald-600 text-white text-xs gap-1">
                    <Sparkles className="h-3 w-3" />
                    Curriculum Completed · Ready for Evaluation
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-xs">
                    Month {currentPhase} in Progress
                  </Badge>
                )}
              </div>

              <CardDescription className="text-xs">
                Your lead coaches verify your competencies during classes. Track what has been marked and what remains for this month.
              </CardDescription>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchChecklist(true)}
              disabled={refreshing || loading}
              className="gap-1.5 text-xs h-8 shrink-0 self-start md:self-auto"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              Refresh Status
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-4 space-y-4">
          {/* Progress Meters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-muted/30 p-3.5 rounded-lg border">
            {/* Current Month Progress */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-primary" />
                  Current Month (Month {currentPhase}) Targets
                </span>
                <span className="font-bold text-foreground">
                  {data.currentMonth?.completedCount} / {data.currentMonth?.totalCount} completed ({data.currentMonth?.progressPercent}%)
                </span>
              </div>
              <Progress value={data.currentMonth?.progressPercent || 0} className="h-2" />
            </div>

            {/* Total 3-Month Program Progress */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Overall 3-Month Curriculum Progress
                </span>
                <span className="font-bold text-foreground">
                  {data.completedCount} / {data.totalCount} completed ({data.progressPercent}%)
                </span>
              </div>
              <Progress value={data.progressPercent || 0} className="h-2" />
            </div>
          </div>

          {/* Guidelines Callout for Active Month */}
          <div className="p-3 bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 rounded-lg text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-blue-900 dark:text-blue-300">
              <Info className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              <span>Guidelines for Month {currentPhase}: {data.currentMonth?.title}</span>
            </div>
            <p className="text-blue-800 dark:text-blue-300/90 leading-relaxed text-[11px] pl-5">
              {data.currentMonth?.guidelines}
            </p>
          </div>

          {/* All 3 Months Tabbed Breakdown */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-3">
            <TabsList className="grid grid-cols-3 w-full">
              {data.phases.map((ph) => {
                const tabVal = `p${ph.phaseNumber}`;
                const isCurrent = ph.phaseNumber === currentPhase;
                return (
                  <TabsTrigger
                    key={ph.phaseNumber}
                    value={tabVal}
                    className="text-xs py-1.5 flex items-center justify-center gap-1.5"
                  >
                    <span>Month {ph.phaseNumber}</span>
                    {ph.isPhaseComplete ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : isCurrent ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    ) : null}
                  </TabsTrigger>
                );
              })}
            </TabsList>

            {data.phases.map((ph) => {
              const tabVal = `p${ph.phaseNumber}`;
              const checkedList = ph.checklist.filter((i) => i.isDone);
              const remainingList = ph.checklist.filter((i) => !i.isDone);

              return (
                <TabsContent key={ph.phaseNumber} value={tabVal} className="space-y-4 mt-2">
                  {/* Phase Subtitle & Summary */}
                  <div className="flex items-center justify-between text-xs px-1">
                    <div>
                      <span className="font-semibold text-sm">
                        Month {ph.phaseNumber}: {ph.title}
                      </span>
                      <p className="text-muted-foreground text-[11px]">
                        {ph.guidelines}
                      </p>
                    </div>
                    <Badge
                      variant={ph.isPhaseComplete ? "default" : "outline"}
                      className={cn(
                        "text-[10px] shrink-0",
                        ph.isPhaseComplete && "bg-emerald-600 text-white"
                      )}
                    >
                      {ph.isPhaseComplete
                        ? "Month Completed"
                        : `${ph.done} of ${ph.total} Completed`}
                    </Badge>
                  </div>

                  {/* Two-Column / Split Section for Remaining vs Checked */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Remaining Targets */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold px-1">
                        <span className="text-amber-800 dark:text-amber-400 flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          Remaining Targets ({remainingList.length})
                        </span>
                        <span className="text-[10px] text-muted-foreground font-normal">
                          Yet to be verified
                        </span>
                      </div>

                      {remainingList.length === 0 ? (
                        <div className="border border-dashed rounded-lg p-5 text-center bg-emerald-50/20 text-xs text-muted-foreground space-y-1">
                          <CheckCircle2 className="h-6 w-6 text-emerald-600 mx-auto" />
                          <p className="font-medium text-foreground">All targets completed!</p>
                          <p className="text-[11px]">
                            You have successfully verified all targets for Month {ph.phaseNumber}.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {remainingList.map((item) => (
                            <div
                              key={item.key}
                              className="p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors text-xs space-y-1 border-l-2 border-l-amber-500"
                            >
                              <div className="font-medium text-foreground flex items-center justify-between">
                                <span>{item.task || item.title}</span>
                                <Badge variant="outline" className="text-[9px] border-amber-300 text-amber-700 bg-amber-50">
                                  Pending
                                </Badge>
                              </div>
                              {item.description && (
                                <p className="text-muted-foreground text-[11px]">
                                  {item.description}
                                </p>
                              )}
                              <p className="text-[10px] text-muted-foreground/80 italic pt-0.5">
                                Lead coach will check this off when observed in class.
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Completed Targets */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold px-1">
                        <span className="text-emerald-800 dark:text-emerald-400 flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Checked & Verified ({checkedList.length})
                        </span>
                        <span className="text-[10px] text-muted-foreground font-normal">
                          Marked by lead coaches
                        </span>
                      </div>

                      {checkedList.length === 0 ? (
                        <div className="border border-dashed rounded-lg p-5 text-center bg-muted/20 text-xs text-muted-foreground space-y-1">
                          <Clock className="h-6 w-6 text-muted-foreground/50 mx-auto" />
                          <p className="font-medium text-foreground">No targets checked yet</p>
                          <p className="text-[11px]">
                            As your lead coaches observe your performance in class, checked targets will appear here.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {checkedList.map((item) => (
                            <div
                              key={item.key}
                              className="p-3 rounded-lg border bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60 text-xs space-y-1"
                            >
                              <div className="font-medium text-foreground flex items-center justify-between">
                                <span className="flex items-center gap-1.5">
                                  <Check className="h-3.5 w-3.5 text-emerald-600 font-bold" />
                                  {item.task || item.title}
                                </span>
                                <Badge className="text-[9px] bg-emerald-600 text-white">
                                  Verified
                                </Badge>
                              </div>

                              {item.description && (
                                <p className="text-muted-foreground text-[11px]">
                                  {item.description}
                                </p>
                              )}

                              {item.completedByCoachName && (
                                <div className="text-[10px] text-emerald-800 dark:text-emerald-400 pt-1 flex items-center gap-1">
                                  <UserCheck className="h-3 w-3" />
                                  <span>Verified by <strong>{item.completedByCoachName}</strong></span>
                                  {item.completedAt && (
                                    <span>
                                      · {format(new Date(item.completedAt), "MMM d, h:mm a")}
                                    </span>
                                  )}
                                </div>
                              )}

                              {item.notes && (
                                <div className="text-[10px] bg-background/80 p-1.5 rounded border text-foreground italic mt-1">
                                  "{item.notes}"
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </TabsContent>
              );
            })}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
