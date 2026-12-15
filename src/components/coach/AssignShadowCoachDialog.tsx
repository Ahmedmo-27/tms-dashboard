"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, UserCheck, Clock, MapPin, GraduationCap } from "lucide-react";
import { useCoachApi } from "@/hooks/useCoachApi";
import toast from "react-hot-toast";
import { ShadowCoachChecklistModal } from "@/components/coach/ShadowCoachChecklistModal";
import type { ShadowCoachSummaryDto } from "@/types/coach.types";
import { normalizeClassCategoryToShadowCategory } from "@/lib/utils/catalog";

interface AssignShadowCoachDialogProps {
  open: boolean;
  onClose: () => void;
  scheduledClassId: string;
  classTitle?: string;
  classCategory?: string;
  startTime?: string;
  endTime?: string;
  location?: string | null;
  leadCoachName?: string;
  currentShadowCoaches?: { id: string; name: string }[];
  onAssigned?: () => void;
}

function formatTime12h(time?: string): string {
  if (!time) return "";
  const [hourStr, minuteStr] = time.split(":");
  const hour = parseInt(hourStr, 10);
  if (isNaN(hour)) return time;
  const minute = minuteStr ?? "00";
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minute} ${period}`;
}

export function AssignShadowCoachDialog({
  open,
  onClose,
  scheduledClassId,
  classTitle,
  classCategory,
  startTime,
  endTime,
  location,
  leadCoachName,
  currentShadowCoaches = [],
  onAssigned,
}: AssignShadowCoachDialogProps) {
  const coachApi = useCoachApi();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shadowCoaches, setShadowCoaches] = useState<ShadowCoachSummaryDto[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [checklistCoachId, setChecklistCoachId] = useState<string | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);

  const normalizedClassCategory = normalizeClassCategoryToShadowCategory(classCategory);

  const currentIds = currentShadowCoaches.map((c) => c.id).filter(Boolean);
  const currentKey = currentIds.join(",");

  // Load active candidates when dialog opens
  useEffect(() => {
    if (!open) return;

    setSelectedIds(currentKey ? currentKey.split(",") : []);
    setLoading(true);

    const loadCoaches = async () => {
      try {
        let res;
        try {
          res = await coachApi.get("/api/coach/managing/shadow-coaches");
        } catch (err: any) {
          if (err.response?.status === 403 || err.response?.status === 404) {
            res = await coachApi.get("/api/admin/shadow-coaches");
          } else {
            throw err;
          }
        }

        const data = res.data?.data || res.data || [];
        if (Array.isArray(data)) {
          setShadowCoaches(data);
        }
      } catch (err: any) {
        console.error("Failed to load shadow coaches for assignment", err);
        toast.error("Failed to load shadow coaches list");
      } finally {
        setLoading(false);
      }
    };

    loadCoaches();
  }, [open, currentKey, coachApi]);

  const saveSelection = () =>
    coachApi.patch(`/api/coach/managing/classes/${scheduledClassId}/shadow-coach`, {
      shadowCoachId: selectedIds,
    });

  const handleSave = async () => {
    if (!scheduledClassId) return;

    setSaving(true);
    try {
      await saveSelection();
      toast.success(
        selectedIds.length === 0
          ? "No shadow coaches on this class"
          : `${selectedIds.length} shadow coach${selectedIds.length > 1 ? "es" : ""} assigned to this class`
      );
      onAssigned?.();
      onClose();
    } catch (err: any) {
      console.error("Failed to assign shadow coaches", err);
      const msg =
        err.response?.data?.message ||
        "Failed to assign shadow coaches. Only managing coaches can modify assignments.";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenTargets = async (coachId: string) => {
    // A coach ticked but not saved yet has no targets on this class, so save first.
    if (!currentIds.includes(coachId)) {
      setSaving(true);
      try {
        await saveSelection();
        toast.success("Assignment saved");
        onAssigned?.();
      } catch (err: any) {
        toast.error(err.response?.data?.message || "Failed to update shadow coach assignment");
        return;
      } finally {
        setSaving(false);
      }
    }

    setChecklistCoachId(coachId);
  };

  const toggleCoach = (coachId: string) =>
    setSelectedIds((prev) =>
      prev.includes(coachId) ? prev.filter((id) => id !== coachId) : [...prev, coachId]
    );

  const rows = [
    ...shadowCoaches
      .map((coach) => {
        const category = coach.shadowCategory || "FUNCTIONAL_TRAINING";
        const metric =
          coach.trackingMode === "attendance"
            ? `${coach.attendedClassesCount ?? 0} classes`
            : coach.trackingMode === "pt_hours"
            ? `${coach.totalPtHours ?? 0} hrs`
            : `Phase ${coach.currentPhase || 1}/3 (${coach.progressPercent ?? 0}%)`;
        return {
          id: coach.coachId,
          name: coach.coachName,
          detail: `${coach.shadowCategoryLabel || category} · ${metric}`,
          targetsLabel: coach.trackingMode === "attendance" ? "Attendance" : "Targets",
          isMismatch: Boolean(normalizedClassCategory && category !== normalizedClassCategory),
        };
      })
      .filter((row) => !row.isMismatch || showAllCategories || selectedIds.includes(row.id)),
    // Assigned coaches who left the shadow programme must stay visible to be removable.
    ...currentShadowCoaches
      .filter((c) => c.id && !shadowCoaches.some((s) => s.coachId === c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        detail: "No longer a shadow coach",
        targetsLabel: "Targets",
        isMismatch: false,
      })),
  ];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                Assign Shadow Coaches
              </DialogTitle>
              <DialogDescription className="text-xs">
                Select one or more shadow coaches in training to accompany the lead coach
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Class Overview */}
        <div className="rounded-lg border bg-muted/40 p-3 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground text-sm">
              {classTitle || "Class Session"}
            </span>
            {leadCoachName && (
              <Badge variant="outline" className="text-[10px]">
                Lead: {leadCoachName}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
            {startTime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatTime12h(startTime)} {endTime ? `– ${formatTime12h(endTime)}` : ""}
              </span>
            )}
            {location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {location}
              </span>
            )}
          </div>
        </div>

        {/* Selection Area */}
        <div className="space-y-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-foreground">
              Shadow Coaches ({selectedIds.length} selected)
            </span>
            <div className="flex items-center gap-3">
              {normalizedClassCategory && (
                <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer select-none">
                  <Checkbox
                    checked={showAllCategories}
                    onCheckedChange={(v) => setShowAllCategories(Boolean(v))}
                    className="h-3.5 w-3.5"
                  />
                  <span>Show all categories</span>
                </label>
              )}
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-6 text-muted-foreground text-xs gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              Loading shadow coaches...
            </div>
          ) : (
            <div className="max-h-64 space-y-1.5 overflow-y-auto">
              {rows.length === 0 && (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No shadow coaches available for this class
                </p>
              )}
              {rows.map((row) => {
                const isSelected = selectedIds.includes(row.id);
                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleCoach(row.id)}
                        disabled={saving || (row.isMismatch && !isSelected)}
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground">{row.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {row.detail}
                        </span>
                      </span>
                    </label>
                    {isSelected && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 shrink-0 gap-1.5 text-xs"
                        onClick={() => handleOpenTargets(row.id)}
                        disabled={saving}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        {row.targetsLabel}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

        </div>

        <DialogFooter className="pt-2 border-t">
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={saving || loading}
              className="gap-1.5"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Assignment"
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>

      {/* Shadow Coach Targets Modal */}
      {checklistCoachId && (
        <ShadowCoachChecklistModal
          open
          onClose={() => setChecklistCoachId(null)}
          scheduledClassId={scheduledClassId}
          classTitle={classTitle}
          shadowCoachId={checklistCoachId}
          shadowCoachName={rows.find((row) => row.id === checklistCoachId)?.name}
        />
      )}
    </Dialog>
  );
}
