"use client";

import { format } from "date-fns";
import { Dumbbell, Users, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CheckinOption } from "@/lib/data/checkin";

const OPTION_ICONS = {
  CLASS: Users,
  PT: UserRound,
  OPEN_GYM: Dumbbell,
} as const;

export function formatTime(value?: string) {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : format(d, "h:mm a");
}

export function optionLabel(option: CheckinOption) {
  const time = formatTime(option.startTime);
  return time ? `${option.title} · ${time}` : option.title;
}

/** Option buttons (resolve) plus a Dismiss button (cancel) for an open entry. */
export function CheckinOptionButtons({
  options,
  disabled,
  onResolve,
  onDismiss,
  size = "sm",
  className,
}: {
  options: CheckinOption[];
  disabled?: boolean;
  onResolve: (key: string) => void;
  onDismiss: () => void;
  size?: "sm" | "lg";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {options.map((option) => {
        const Icon = OPTION_ICONS[option.type] ?? Dumbbell;
        return (
          <Button
            key={option.key}
            size={size}
            variant="secondary"
            className="gap-1.5"
            disabled={disabled}
            onClick={() => onResolve(option.key)}
          >
            <Icon className="h-4 w-4" />
            {optionLabel(option)}
          </Button>
        );
      })}
      <Button
        size={size}
        variant="ghost"
        className="gap-1.5"
        disabled={disabled}
        onClick={onDismiss}
      >
        <X className="h-4 w-4" />
        Dismiss
      </Button>
    </div>
  );
}
