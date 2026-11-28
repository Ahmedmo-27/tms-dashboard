"use client";

import { useEffect, useState } from "react";
import { format, formatDate, isAfter, startOfDay } from "date-fns";
import { Download, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DialogDatePicker } from "./dialog-date-picker";
import { downloadNationalIdPaymentsExcel } from "@/lib/data/payments";

interface ExportNationalIdPaymentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFromDate?: Date;
  initialToDate?: Date;
}

export function ExportNationalIdPaymentsDialog({
  open,
  onOpenChange,
  initialFromDate,
  initialToDate,
}: ExportNationalIdPaymentsDialogProps) {
  const [fromDate, setFromDate] = useState<Date | undefined>(initialFromDate);
  const [toDate, setToDate] = useState<Date | undefined>(initialToDate);
  const [activeDateField, setActiveDateField] = useState<"from" | "to" | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialFromDate) setFromDate(initialFromDate);
    if (initialToDate) setToDate(initialToDate);
  }, [open, initialFromDate, initialToDate]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !isExporting) {
      setFromDate(undefined);
      setToDate(undefined);
      setActiveDateField(null);
    }
    onOpenChange(nextOpen);
  };

  const handleExport = async () => {
    if (!fromDate || !toDate) {
      toast.error("Please select both a start date and an end date.");
      return;
    }

    const from = startOfDay(fromDate);
    const to = startOfDay(toDate);
    if (isAfter(from, to)) {
      toast.error("Start date must be before or equal to the end date.");
      return;
    }

    const startStr = formatDate(from, "yyyy-MM-dd");
    const endStr = formatDate(to, "yyyy-MM-dd");

    setIsExporting(true);
    try {
      await downloadNationalIdPaymentsExcel(startStr, endStr);
      toast.success("Exported National ID payments.");
      handleOpenChange(false);
    } catch (error) {
      console.error("Error exporting National ID payments:", error);
      toast.error("Failed to export National ID payments.");
    } finally {
      setIsExporting(false);
    }
  };

  const rangeSummary =
    fromDate && toDate
      ? `${format(fromDate, "dd MMM yyyy")} to ${format(toDate, "dd MMM yyyy")}`
      : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="flex w-[calc(100%-1rem)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 max-sm:top-4 max-sm:translate-y-0 max-sm:max-h-[calc(100dvh-2rem)] sm:max-h-[min(90dvh,100vh)] sm:max-w-md"
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle>Export National ID Payments</DialogTitle>
            <DialogDescription>
              Export package payments linked to users with a National ID (excluding
              drop-ins and package credit deductions).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-4">
            <DialogDatePicker
              label="From"
              selectedDate={fromDate}
              onDateChange={setFromDate}
              placeholder="Select start date"
              open={activeDateField === "from"}
              onOpenChange={(isOpen) => setActiveDateField(isOpen ? "from" : null)}
            />

            <DialogDatePicker
              label="To"
              selectedDate={toDate}
              onDateChange={setToDate}
              placeholder="Select end date"
              open={activeDateField === "to"}
              onOpenChange={(isOpen) => setActiveDateField(isOpen ? "to" : null)}
            />

            {rangeSummary && (
              <p className="text-sm text-muted-foreground rounded-md border bg-muted/40 p-3">
                Exporting package payments with National ID from{" "}
                <span className="font-medium text-foreground">{rangeSummary}</span>.
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="relative z-10 shrink-0 border-t bg-background p-4 sm:p-6">
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isExporting}
            className="min-h-[44px] touch-manipulation sm:min-h-9"
          >
            Cancel
          </Button>
          <Button
            onClick={handleExport}
            disabled={isExporting || !fromDate || !toDate}
            className="min-h-[44px] touch-manipulation sm:min-h-9"
          >
            {isExporting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Exporting…
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" />
                Download Excel
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
