"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import toast from "react-hot-toast";
import { CheckCircle2, Clock, Loader2, Nfc, XCircle } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { startVisibleInterval } from "@/lib/utils/visible-interval";
import { createTmsSocket } from "@/lib/socket";
import type { Location } from "@/lib/data/locations";
import {
  cancelCheckinEntry,
  getCheckinEntries,
  resolveCheckinEntry,
  scanAccessCard,
  type CardDoor,
  type CardScanResult,
  type CheckinEntry,
  type CheckinOption,
} from "@/lib/data/checkin";
import {
  CheckinOptionButtons,
  formatTime,
} from "@/components/ui/check-in/checkin-option-buttons";
import { CheckinEntriesList } from "@/components/ui/check-in/checkin-entries-list";

const BRANCH_STORAGE_KEY = "tms:card-checkin-branch";
const RESULT_RESET_MS = 5000;
const ENTRIES_POLL_MS = 60_000;

const ENTRY_SOCKET_EVENTS = [
  "CARD-ENTRY-AWAITING",
  "CARD-ENTRY-RESOLVED",
  "CARD-ENTRY-UNANSWERED",
  "CARD-ENTRY-CANCELLED",
  "SUCCESS-SCAN",
  "FAILED-SCAN",
] as const;

type DeskResult =
  | {
      kind: "success";
      memberName: string;
      title: string;
      detail?: string;
      repeat?: boolean;
    }
  | {
      kind: "awaiting";
      entryId?: string;
      memberName: string;
      options: CheckinOption[];
      expiresAt?: string;
    }
  | {
      kind: "failure";
      memberName?: string;
      message: string;
    };

type EntrySocketPayload = {
  entryId?: string;
  locationId?: string;
  member?: { name?: string } | string;
  checkedInTo?: CheckinOption;
};

function cairoToday() {
  return formatInTimeZone(new Date(), "Africa/Cairo", "yyyy-MM-dd");
}

function toDeskResult(data: CardScanResult): DeskResult {
  const memberName = data.member?.name ?? "Member";
  if (data.status === "SUCCESS") {
    return {
      kind: "success",
      memberName,
      // No checkedInTo: a logged pass with nothing charged; the message explains it.
      title: data.checkedInTo?.title ?? data.message ?? "Checked in",
      detail: formatTime(data.checkedInTo?.startTime),
      repeat: data.repeat,
    };
  }
  if (data.status === "AWAITING_CHOICE") {
    return {
      kind: "awaiting",
      entryId: data.entryId,
      memberName,
      options: data.options ?? [],
      expiresAt: data.expiresAt,
    };
  }
  return {
    kind: "failure",
    memberName: data.member?.name,
    message: data.message ?? "Check-in failed.",
  };
}

export function CardCheckInDesk({ branches }: { branches: Location[] }) {
  const [locationId, setLocationId] = useState<string>("");
  const [door, setDoor] = useState<CardDoor>("ENTRANCE");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DeskResult | null>(null);
  const [readerFocused, setReaderFocused] = useState(false);
  const [entries, setEntries] = useState<CheckinEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [pendingEntryId, setPendingEntryId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const selectOpenRef = useRef(false);
  const busyRef = useRef(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locationIdRef = useRef("");
  const entriesRequestRef = useRef(0);
  const resultRef = useRef<DeskResult | null>(null);

  // Restore the saved branch, falling back to the only branch when there is one.
  useEffect(() => {
    const saved = window.localStorage.getItem(BRANCH_STORAGE_KEY);
    if (saved && branches.some((b) => b._id === saved)) {
      setLocationId(saved);
    } else if (branches.length === 1) {
      setLocationId(branches[0]._id);
    }
  }, [branches]);

  useEffect(() => {
    locationIdRef.current = locationId;
  }, [locationId]);

  const focusReader = useCallback(() => {
    if (selectOpenRef.current) return;
    inputRef.current?.focus();
  }, []);

  const showResult = useCallback((next: DeskResult | null) => {
    resultRef.current = next;
    setResult(next);
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = null;
    // An awaiting result stays until it is resolved, dismissed or replaced.
    if (next && next.kind !== "awaiting") {
      resetTimerRef.current = setTimeout(() => {
        resultRef.current = null;
        setResult(null);
      }, RESULT_RESET_MS);
    }
  }, []);

  const loadEntries = useCallback(async () => {
    const id = locationIdRef.current;
    if (!id) return;
    const requestId = ++entriesRequestRef.current;
    setEntriesLoading(true);
    const res = await getCheckinEntries(id, cairoToday());
    if (requestId !== entriesRequestRef.current) return;
    setEntriesLoading(false);
    if (res.ok) {
      setEntries(res.data);
    } else {
      toast.error(res.message);
    }
  }, []);

  useEffect(() => {
    setEntries([]);
    if (!locationId) return;
    void loadEntries();
    return startVisibleInterval(() => void loadEntries(), ENTRIES_POLL_MS);
  }, [locationId, loadEntries]);

  useEffect(() => {
    focusReader();
    const onWindowFocus = () => {
      focusReader();
      void loadEntries();
    };
    window.addEventListener("focus", onWindowFocus);
    return () => window.removeEventListener("focus", onWindowFocus);
  }, [focusReader, loadEntries]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  // Live updates: refresh the list for this branch, and update an awaiting panel.
  useEffect(() => {
    const socket = createTmsSocket();
    const handlers = ENTRY_SOCKET_EVENTS.map((event) => {
      const handler = (payload?: EntrySocketPayload) => {
        if (payload?.locationId && payload.locationId !== locationIdRef.current) {
          return;
        }
        const current = resultRef.current;
        if (
          current?.kind === "awaiting" &&
          current.entryId &&
          payload?.entryId === current.entryId
        ) {
          if (event === "CARD-ENTRY-RESOLVED" && payload.checkedInTo) {
            showResult({
              kind: "success",
              memberName: current.memberName,
              title: payload.checkedInTo.title,
              detail: formatTime(payload.checkedInTo.startTime),
            });
          } else if (
            event === "CARD-ENTRY-CANCELLED" ||
            event === "CARD-ENTRY-UNANSWERED"
          ) {
            showResult(null);
          }
        }
        void loadEntries();
      };
      socket.on(event, handler);
      return [event, handler] as const;
    });
    return () => {
      handlers.forEach(([event, handler]) => socket.off(event, handler));
      socket.disconnect();
    };
  }, [loadEntries, showResult]);

  const handleBranchChange = (id: string) => {
    setLocationId(id);
    window.localStorage.setItem(BRANCH_STORAGE_KEY, id);
    showResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const scanned = code.trim();
    setCode("");
    if (!scanned || busyRef.current) return;
    if (!locationId) {
      showResult({ kind: "failure", message: "Choose a branch first." });
      return;
    }

    busyRef.current = true;
    setBusy(true);
    try {
      const res = await scanAccessCard(scanned, locationId, door);
      showResult(
        res.ok ? toDeskResult(res.data) : { kind: "failure", message: res.message },
      );
    } catch {
      showResult({
        kind: "failure",
        message: "Could not reach the server. Try again.",
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
      focusReader();
      void loadEntries();
    }
  };

  const handleResolve = async (entryId: string, key: string) => {
    setPendingEntryId(entryId);
    try {
      const res = await resolveCheckinEntry(entryId, key);
      if (res.ok) {
        showResult(toDeskResult(res.data));
      } else {
        toast.error(
          res.code === "CHECKIN_CLOSED"
            ? "This entry was already answered."
            : res.message,
        );
        if (res.code === "CHECKIN_CLOSED" && resultRef.current?.kind === "awaiting") {
          showResult(null);
        }
      }
    } finally {
      setPendingEntryId(null);
      focusReader();
      void loadEntries();
    }
  };

  const handleDismiss = async (entryId: string) => {
    setPendingEntryId(entryId);
    try {
      const res = await cancelCheckinEntry(entryId);
      if (!res.ok) toast.error(res.message);
      const current = resultRef.current;
      if (current?.kind === "awaiting" && current.entryId === entryId) {
        showResult(null);
      }
    } finally {
      setPendingEntryId(null);
      focusReader();
      void loadEntries();
    }
  };

  if (branches.length === 0) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">
          No branch uses access-card check-in. Set a branch&apos;s check-in mode
          to &quot;Access card&quot; on the QR Codes page first.
        </p>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-[calc(100vh-8rem)] flex-col gap-6 p-6"
      onClick={focusReader}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">Branch</span>
          <Select
            value={locationId}
            onValueChange={handleBranchChange}
            onOpenChange={(open) => {
              selectOpenRef.current = open;
              if (!open) setTimeout(focusReader, 0);
            }}
          >
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Choose a branch" />
            </SelectTrigger>
            <SelectContent>
              {branches.map((b) => (
                <SelectItem key={b._id} value={b._id}>
                  {b.branchName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="ml-2 inline-flex rounded-md border p-0.5" role="group" aria-label="Door">
            {(["ENTRANCE", "CLASS"] as const).map((d) => (
              <Button
                key={d}
                type="button"
                size="sm"
                variant={door === d ? "default" : "ghost"}
                className="h-7"
                aria-pressed={door === d}
                onClick={() => setDoor(d)}
              >
                {d === "ENTRANCE" ? "Entrance" : "Class"}
              </Button>
            ))}
          </div>
        </div>
        <div
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium",
            readerFocused
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "bg-amber-500/10 text-amber-600 dark:text-amber-400",
          )}
        >
          <Nfc className="h-3.5 w-3.5" />
          {readerFocused ? "Reader ready" : "Click anywhere to enable the reader"}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="sr-only">
        <label htmlFor="card-reader-input">Card number</label>
        <input
          id="card-reader-input"
          ref={inputRef}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onFocus={() => setReaderFocused(true)}
          onBlur={() => {
            setReaderFocused(false);
            // Take focus back unless the user moved to another control.
            setTimeout(() => {
              const active = document.activeElement;
              if (!active || active === document.body) focusReader();
            }, 0);
          }}
          autoComplete="off"
          autoFocus
        />
      </form>

      <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(320px,2fr)]">
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-2xl border-2 p-10 text-center transition-colors",
            !result && "border-dashed border-border bg-card/40",
            result?.kind === "success" &&
              "border-emerald-600 bg-emerald-500 text-white",
            result?.kind === "awaiting" &&
              "border-amber-600 bg-amber-400 text-amber-950",
            result?.kind === "failure" && "border-red-700 bg-red-600 text-white",
          )}
        >
          {busy ? (
            <>
              <Loader2 className="h-16 w-16 animate-spin text-muted-foreground" />
              <p className="text-2xl text-muted-foreground">Checking card…</p>
            </>
          ) : !result ? (
            <>
              <Nfc className="h-20 w-20 text-muted-foreground" />
              <p className="text-3xl font-semibold">Tap a card</p>
              <p className="text-muted-foreground">
                {locationId
                  ? "The member is checked into their class, PT, or open gym."
                  : "Choose a branch to start."}
              </p>
            </>
          ) : result.kind === "success" ? (
            <>
              <CheckCircle2 className="h-24 w-24" />
              <p className="text-5xl font-bold">{result.memberName}</p>
              <p className="text-3xl font-semibold">{result.title}</p>
              {result.detail && <p className="text-xl opacity-90">{result.detail}</p>}
              {result.repeat && (
                <p className="rounded-full bg-white/20 px-4 py-1 text-base">
                  Already checked in, nothing new recorded
                </p>
              )}
            </>
          ) : result.kind === "awaiting" ? (
            <>
              <Clock className="h-20 w-20" />
              <p className="text-4xl font-bold">
                Waiting for {result.memberName} to choose
              </p>
              <p className="text-lg">
                The question was sent to their phone
                {formatTime(result.expiresAt)
                  ? `, open until ${formatTime(result.expiresAt)}`
                  : ""}
                . Or pick for them:
              </p>
              {result.entryId ? (
                <CheckinOptionButtons
                  size="lg"
                  className="justify-center"
                  options={result.options}
                  disabled={pendingEntryId === result.entryId}
                  onResolve={(key) => void handleResolve(result.entryId!, key)}
                  onDismiss={() => void handleDismiss(result.entryId!)}
                />
              ) : (
                <ul className="text-xl font-medium">
                  {result.options.map((o) => (
                    <li key={o.key}>{o.title}</li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <XCircle className="h-24 w-24" />
              {result.memberName && (
                <p className="text-4xl font-bold">{result.memberName}</p>
              )}
              <p className="max-w-2xl text-3xl font-semibold">{result.message}</p>
            </>
          )}
        </div>

        <CheckinEntriesList
          entries={entries}
          loading={entriesLoading}
          pendingEntryId={pendingEntryId}
          onResolve={(entryId, key) => void handleResolve(entryId, key)}
          onDismiss={(entryId) => void handleDismiss(entryId)}
        />
      </div>
    </div>
  );
}
