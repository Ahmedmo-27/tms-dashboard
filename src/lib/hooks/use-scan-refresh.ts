import { useCallback, useRef } from "react";
import type { ScanEventScope } from "@/lib/socket";
import { useCoalescedRefresh } from "./use-coalesced-refresh";

export interface ScanChanges {
  /** Something unknown changed: reload the whole day. */
  all: boolean;
  /** Personal training / open gym check-ins changed. */
  checkIns: boolean;
  /** Classes with a new scan. */
  scids: string[];
}

const isId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

/**
 * Turns live scan events into the smallest reload that covers them. Events for
 * another branch are ignored, and a burst is merged into one reload. An event
 * that does not say what it changed reloads everything.
 */
export function useScanRefresh(
  reload: (changes: ScanChanges) => Promise<unknown>,
  branchId?: string
): (event?: ScanEventScope) => void {
  const pending = useRef({ all: false, checkIns: false, scids: new Set<string>() });

  const start = useCoalescedRefresh(
    useCallback(() => {
      const { all, checkIns, scids } = pending.current;
      pending.current = { all: false, checkIns: false, scids: new Set() };
      return reload({ all, checkIns, scids: [...scids] });
    }, [reload])
  );

  return useCallback(
    (event) => {
      if (isId(branchId) && isId(event?.locationId) && event.locationId !== branchId) return;
      if (event?.scope === "attendance") pending.current.checkIns = true;
      else if (event?.scope === "class" && isId(event.scid)) pending.current.scids.add(event.scid);
      else pending.current.all = true;
      start();
    },
    [branchId, start]
  );
}
