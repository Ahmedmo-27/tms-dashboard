"use client";

import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { CheckinEntry, CheckinEntryStatus } from "@/lib/data/checkin";
import {
  CheckinOptionButtons,
  formatTime,
  optionLabel,
} from "@/components/ui/check-in/checkin-option-buttons";

const STATUS_STYLES: Record<CheckinEntryStatus, { label: string; className: string }> = {
  RECORDED: {
    label: "Checked in",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  },
  PENDING_CLASS: {
    label: "Waiting for class door tap",
    className: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  },
  AWAITING_CHOICE: {
    label: "Waiting for member",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  },
  UNANSWERED: {
    label: "Unanswered",
    className: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
  },
  CANCELLED: {
    label: "Dismissed",
    className: "bg-muted text-muted-foreground",
  },
  FAILED: {
    label: "Failed",
    className: "bg-red-500/15 text-red-700 dark:text-red-400",
  },
};

const RESOLVED_BY_LABELS = {
  AUTO: "auto",
  MEMBER: "by member",
  STAFF: "by staff",
} as const;

export function CheckinEntriesList({
  entries,
  loading,
  pendingEntryId,
  onResolve,
  onDismiss,
}: {
  entries: CheckinEntry[];
  loading: boolean;
  pendingEntryId: string | null;
  onResolve: (entryId: string, key: string) => void;
  onDismiss: (entryId: string) => void;
}) {
  return (
    <div className="flex min-h-0 flex-col rounded-2xl border">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Today&apos;s entries</h2>
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : (
          <span className="text-xs text-muted-foreground">{entries.length}</span>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">
          {loading ? "Loading…" : "No taps yet today."}
        </p>
      ) : (
        <ul className="divide-y overflow-y-auto">
          {entries.map((entry) => {
            const style = STATUS_STYLES[entry.status] ?? STATUS_STYLES.FAILED;
            const open =
              entry.status === "AWAITING_CHOICE" || entry.status === "UNANSWERED";
            return (
              <li
                key={entry.entryId}
                className={cn(
                  "space-y-2 px-4 py-3",
                  entry.status === "UNANSWERED" && "bg-orange-500/5",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {entry.member?.name ?? "Unknown member"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatTime(entry.tappedAt) ?? "—"}
                      {entry.checkedInTo && ` · ${optionLabel(entry.checkedInTo)}`}
                      {entry.checkedInTo &&
                        entry.resolvedBy &&
                        ` (${RESOLVED_BY_LABELS[entry.resolvedBy] ?? entry.resolvedBy})`}
                      {(entry.status === "FAILED" || (!entry.checkedInTo && entry.status === "RECORDED")) &&
                        entry.message &&
                        ` · ${entry.message}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {entry.door && (
                      <Badge variant="outline" className="text-[10px]">
                        {entry.door === "CLASS" ? "Class door" : "Entrance"}
                      </Badge>
                    )}
                    <Badge variant="outline" className={cn("border-0", style.className)}>
                      {style.label}
                    </Badge>
                  </div>
                </div>
                {open && (
                  <CheckinOptionButtons
                    options={entry.options ?? []}
                    disabled={pendingEntryId === entry.entryId}
                    onResolve={(key) => onResolve(entry.entryId, key)}
                    onDismiss={() => onDismiss(entry.entryId)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
