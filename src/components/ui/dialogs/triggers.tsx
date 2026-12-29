"use client";

/**
 * The buttons that open the larger dialogs. Kept apart from the dialogs so a
 * page can show them without downloading the dialogs (see lazy.tsx).
 */
import type { ComponentProps } from "react";
import { startOfDay } from "date-fns";
import { DollarSign, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

type ButtonProps = ComponentProps<typeof Button>;

export function EditScanTrigger(props: ButtonProps) {
  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className="h-6 w-6 text-muted-foreground hover:text-foreground"
      aria-label="Edit check-in"
      {...props}
    >
      <Pencil className="h-3.5 w-3.5" />
    </Button>
  );
}

export function SettleClassTrigger(props: ButtonProps) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="h-7 text-xs gap-1 border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 cursor-pointer"
      {...props}
    >
      <DollarSign className="h-3 w-3" />
      Settle
    </Button>
  );
}

export function WalkInTrigger({ compact, ...props }: ButtonProps & { compact?: boolean }) {
  return (
    <Button
      variant={compact ? "outline" : "ghost"}
      size={compact ? "sm" : "default"}
      onSelect={(e) => e.preventDefault()}
      className={compact ? "cursor-pointer" : "cursor-pointer border-2 w-full"}
      {...props}
    >
      <Plus />
      {compact ? "Walk-in" : "Add Walk In"}
    </Button>
  );
}

export function ScheduleClassTrigger({ date, ...props }: ButtonProps & { date?: Date }) {
  return (
    <Button
      disabled={!date || startOfDay(date) < startOfDay(new Date())}
      className="w-full sm:w-auto"
      {...props}
    >
      <Plus className="mr-2 h-4 w-4" />
      <span className="hidden sm:inline">Schedule Class</span>
      <span className="sm:hidden">Schedule</span>
    </Button>
  );
}

export function BookMemberClassTrigger(props: ButtonProps) {
  return (
    <Button variant="outline" size="sm" {...props}>
      Book a class
    </Button>
  );
}

export function RegisterMemberTrigger(props: ButtonProps) {
  return (
    <Button className="w-full md:w-auto min-h-[40px]" {...props}>
      <Plus className="mr-2 h-4 w-4" />
      <span className="hidden sm:inline">Add Member</span>
      <span className="sm:hidden">Add</span>
    </Button>
  );
}
