import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useCoalescedRefresh } from "@/lib/hooks/use-coalesced-refresh";

/** A run whose calls each wait until the test resolves them, in order. */
function heldRun() {
  const releases: Array<() => void> = [];
  const run = vi.fn(
    () => new Promise<void>((resolve) => releases.push(resolve))
  );
  const releaseNext = async () => {
    await act(async () => {
      releases.shift()?.();
      await Promise.resolve();
      await Promise.resolve();
    });
  };
  return { run, releaseNext };
}

describe("useCoalescedRefresh", () => {
  it("runs immediately on the first request", () => {
    const { run } = heldRun();
    const { result } = renderHook(() => useCoalescedRefresh(run));
    act(() => result.current());
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("turns a burst during a run into exactly one catch-up run", async () => {
    const { run, releaseNext } = heldRun();
    const { result } = renderHook(() => useCoalescedRefresh(run));
    act(() => {
      for (let i = 0; i < 20; i++) result.current();
    });
    expect(run).toHaveBeenCalledTimes(1);
    await releaseNext();
    expect(run).toHaveBeenCalledTimes(2);
    await releaseNext();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("always follows a request with a run that starts after it", async () => {
    const { run, releaseNext } = heldRun();
    const { result } = renderHook(() => useCoalescedRefresh(run));
    act(() => result.current());
    await releaseNext();
    // Idle again: the next request runs straight away.
    act(() => result.current());
    expect(run).toHaveBeenCalledTimes(2);
    // A request during the catch-up run gets its own run afterwards.
    act(() => result.current());
    await releaseNext();
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("keeps going after a failed run", async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    const { result } = renderHook(() => useCoalescedRefresh(run));
    await act(async () => {
      result.current();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      result.current();
      await Promise.resolve();
    });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("uses the latest run function (for example a new selected date)", async () => {
    const first = vi.fn().mockResolvedValue(undefined);
    const second = vi.fn().mockResolvedValue(undefined);
    const { result, rerender } = renderHook(({ run }) => useCoalescedRefresh(run), {
      initialProps: { run: first },
    });
    const request = result.current;
    rerender({ run: second });
    expect(result.current).toBe(request);
    await act(async () => {
      result.current();
      await Promise.resolve();
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
