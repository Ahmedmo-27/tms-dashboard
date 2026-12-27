import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getToken = vi.fn<() => Promise<string | null>>();
vi.mock("@/lib/cookie", () => ({ getToken: vi.fn() }));
vi.mock("@/lib/session-token", () => ({ fetchSessionToken: () => getToken() }));

async function load() {
  vi.resetModules();
  return import("@/lib/client-token");
}

describe("getClientToken", () => {
  beforeEach(() => {
    getToken.mockReset();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("asks the server once for many parallel requests", async () => {
    getToken.mockResolvedValue("tok-a");
    const { getClientToken } = await load();
    const results = await Promise.all(Array.from({ length: 8 }, () => getClientToken()));
    expect(results).toEqual(Array(8).fill("tok-a"));
    expect(getToken).toHaveBeenCalledTimes(1);
  });

  it("reuses the token within the TTL and refreshes after it", async () => {
    getToken.mockResolvedValueOnce("tok-a").mockResolvedValueOnce("tok-b");
    const { getClientToken } = await load();
    expect(await getClientToken()).toBe("tok-a");
    vi.advanceTimersByTime(30_000);
    expect(await getClientToken()).toBe("tok-a");
    vi.advanceTimersByTime(31_000);
    expect(await getClientToken()).toBe("tok-b");
    expect(getToken).toHaveBeenCalledTimes(2);
  });

  it("does not cache a missing token, so a later login is picked up", async () => {
    getToken.mockResolvedValueOnce(null).mockResolvedValueOnce("tok-a");
    const { getClientToken } = await load();
    expect(await getClientToken()).toBeNull();
    expect(await getClientToken()).toBe("tok-a");
  });

  it("clear() forces a fresh lookup (login / logout)", async () => {
    getToken.mockResolvedValueOnce("user-a").mockResolvedValueOnce("user-b");
    const { getClientToken, clearClientToken } = await load();
    expect(await getClientToken()).toBe("user-a");
    clearClientToken();
    expect(await getClientToken()).toBe("user-b");
  });

  it("drops a lookup that was in flight when clear() ran", async () => {
    let resolveOld!: (t: string) => void;
    getToken
      .mockReturnValueOnce(new Promise((r) => (resolveOld = r)))
      .mockResolvedValueOnce("user-b")
      .mockResolvedValueOnce("user-b");
    const { getClientToken, clearClientToken } = await load();
    const old = getClientToken();
    clearClientToken();
    resolveOld("user-a");
    await old;
    // The stale answer was not cached: the next call asks again.
    expect(await getClientToken()).toBe("user-b");
    expect(getToken).toHaveBeenCalledTimes(2);
  });

  it("clears when the tab becomes visible again", async () => {
    getToken.mockResolvedValueOnce("user-a").mockResolvedValueOnce("user-b");
    const { getClientToken } = await load();
    expect(await getClientToken()).toBe("user-a");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(await getClientToken()).toBe("user-b");
  });
});
