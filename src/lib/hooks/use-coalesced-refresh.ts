import { useCallback, useEffect, useRef } from "react";

/**
 * Returns a `request()` that runs `run` at most once at a time.
 *
 * A request made while a run is in flight does not start a second one; it
 * marks one more run to start as soon as the current one finishes. Every
 * request is therefore followed by a run that starts after it, so nothing is
 * missed, but a burst of requests (for example one socket event per scan at
 * class start) costs two runs instead of one each.
 */
export function useCoalescedRefresh(run: () => Promise<unknown>): () => void {
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  const state = useRef({ running: false, pending: false });

  return useCallback(() => {
    const s = state.current;
    if (s.running) {
      s.pending = true;
      return;
    }
    s.running = true;
    void (async () => {
      try {
        do {
          s.pending = false;
          try {
            await runRef.current();
          } catch {
            // The caller reports its own errors; keep draining requests.
          }
        } while (s.pending);
      } finally {
        s.running = false;
      }
    })();
  }, []);
}
