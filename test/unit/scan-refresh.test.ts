import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useScanRefresh, type ScanChanges } from "@/lib/hooks/use-scan-refresh";
import { startVisibleInterval } from "@/lib/utils/visible-interval";

const CAIRO = "a".repeat(24);
const COAST = "b".repeat(24);
const ONE = "1".repeat(24);
const TWO = "2".repeat(24);

function setup(branch?: string) {
  const releases: (() => void)[] = [];
  const reload = vi.fn((_: ScanChanges) => new Promise<void>((resolve) => releases.push(resolve)));
  const { result } = renderHook(() => useScanRefresh(reload, branch));
  const release = () =>
    act(async () => {
      releases.shift()?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  return { notify: result.current, reload, release };
}

describe("useScanRefresh", () => {
  it("merges a burst into one reload of only what changed", async () => {
    const { notify, reload, release } = setup();
    act(() => notify({ scope: "class", scid: ONE }));
    expect(reload).toHaveBeenLastCalledWith({ all: false, checkIns: false, scids: [ONE] });
    act(() => {
      notify({ scope: "class", scid: TWO });
      notify({ scope: "class", scid: TWO });
      notify({ scope: "attendance" });
    });
    await release();
    expect(reload).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenLastCalledWith({ all: false, checkIns: true, scids: [TWO] });
  });

  it("reloads everything when the event does not say what changed", () => {
    const { notify, reload } = setup();
    act(() => notify());
    expect(reload.mock.calls[0][0].all).toBe(true);
  });

  it("ignores other branches, but not events without a branch", async () => {
    const { notify, reload } = setup(CAIRO);
    act(() => notify({ scope: "class", scid: ONE, locationId: COAST }));
    expect(reload).not.toHaveBeenCalled();
    act(() => notify({ scope: "class", scid: ONE }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe("startVisibleInterval", () => {
  afterEach(() => vi.useRealTimers());

  it("pauses in a hidden tab and catches up when shown", () => {
    vi.useFakeTimers();
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const run = vi.fn();
    const stop = startVisibleInterval(run, 1000);
    vi.advanceTimersByTime(2000);
    expect(run).toHaveBeenCalledTimes(2);
    hidden.mockReturnValue(true);
    vi.advanceTimersByTime(5000);
    expect(run).toHaveBeenCalledTimes(2);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(run).toHaveBeenCalledTimes(3);
    stop();
    vi.advanceTimersByTime(5000);
    expect(run).toHaveBeenCalledTimes(3);
    hidden.mockRestore();
  });
});
