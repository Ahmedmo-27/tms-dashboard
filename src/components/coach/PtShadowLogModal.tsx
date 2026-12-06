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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Clock, Loader2, UserCheck } from "lucide-react";
import { useCoachApi } from "@/hooks/useCoachApi";
import {
  createPtShadowLog,
  getPtShadowClients,
  getPtShadowCoaches,
} from "@/lib/data/coach-portal";
import toast from "react-hot-toast";
import { format } from "date-fns";

interface PtShadowLogModalProps {
  open: boolean;
  onClose: () => void;
  defaultClientId?: string;
  onLogged?: () => void;
}

export function PtShadowLogModal({
  open,
  onClose,
  defaultClientId,
  onLogged,
}: PtShadowLogModalProps) {
  const coachApi = useCoachApi();
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [shadowCoaches, setShadowCoaches] = useState<
    { coachId: string; coachName: string; phoneNumber?: string }[]
  >([]);
  const [clients, setClients] = useState<
    { memberId: string; name: string; phoneNumber?: string }[]
  >([]);

  const [shadowCoachId, setShadowCoachId] = useState("");
  const [clientId, setClientId] = useState(defaultClientId || "");
  const [sessionDate, setSessionDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [hours, setHours] = useState("1");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setClientId(defaultClientId || "");
    setSessionDate(format(new Date(), "yyyy-MM-dd"));
    setHours("1");
    setNotes("");

    let cancelled = false;
    const loadOptions = async () => {
      setLoadingOptions(true);
      try {
        const [coachesList, clientsList] = await Promise.all([
          getPtShadowCoaches(coachApi),
          getPtShadowClients(coachApi),
        ]);
        if (!cancelled) {
          setShadowCoaches(coachesList);
          setClients(clientsList);
          if (coachesList.length === 1) {
            setShadowCoachId(coachesList[0].coachId);
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          toast.error(err?.response?.data?.message || "Failed to load PT shadow options");
        }
      } finally {
        if (!cancelled) setLoadingOptions(false);
      }
    };
    loadOptions();
    return () => {
      cancelled = true;
    };
  }, [open, coachApi, defaultClientId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shadowCoachId) {
      toast.error("Please select a PT shadow coach");
      return;
    }
    if (!clientId) {
      toast.error("Please select the client shadowed with");
      return;
    }
    const numericHours = Number(hours);
    if (isNaN(numericHours) || numericHours < 0.25 || numericHours > 12) {
      toast.error("Hours must be between 0.25 and 12");
      return;
    }

    setSubmitting(true);
    try {
      await createPtShadowLog(coachApi, {
        shadowCoachId,
        clientId,
        sessionDate,
        hours: numericHours,
        notes: notes.trim() || undefined,
      });
      toast.success("PT shadow hours logged successfully");
      onLogged?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to log PT shadow hours");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Log PT Shadow Hours
          </DialogTitle>
          <DialogDescription className="text-xs">
            Record hours a PT shadow coach shadowed with you and which client they shadowed with.
          </DialogDescription>
        </DialogHeader>

        {loadingOptions ? (
          <div className="flex items-center justify-center py-10 gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            Loading PT shadow coaches and clients...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">PT Shadow Coach *</Label>
              <Select value={shadowCoachId} onValueChange={setShadowCoachId} disabled={submitting}>
                <SelectTrigger>
                  <SelectValue placeholder="Select PT shadow coach" />
                </SelectTrigger>
                <SelectContent>
                  {shadowCoaches.length === 0 ? (
                    <SelectItem value="none" disabled>
                      No PT shadow coaches available
                    </SelectItem>
                  ) : (
                    shadowCoaches.map((sc) => (
                      <SelectItem key={sc.coachId} value={sc.coachId}>
                        {sc.coachName}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Client Shadowed With *</Label>
              <Select value={clientId} onValueChange={setClientId} disabled={submitting}>
                <SelectTrigger>
                  <SelectValue placeholder="Select PT client" />
                </SelectTrigger>
                <SelectContent>
                  {clients.length === 0 ? (
                    <SelectItem value="none" disabled>
                      No PT clients found
                    </SelectItem>
                  ) : (
                    clients.map((cl) => (
                      <SelectItem key={cl.memberId} value={cl.memberId}>
                        {cl.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pt-shadow-date" className="text-xs font-medium">
                  Session Date *
                </Label>
                <Input
                  id="pt-shadow-date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  required
                  disabled={submitting}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pt-shadow-hours" className="text-xs font-medium">
                  Hours Shadowed *
                </Label>
                <Input
                  id="pt-shadow-hours"
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="12"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  required
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pt-shadow-notes" className="text-xs font-medium">
                Notes (Optional)
              </Label>
              <Textarea
                id="pt-shadow-notes"
                rows={2}
                placeholder="e.g. Assisted with squat cues and warm-up..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={submitting}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || shadowCoaches.length === 0}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                    Saving...
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4 mr-1.5" />
                    Log Hours
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
