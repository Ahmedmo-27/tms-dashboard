import { beforeEach, describe, expect, it, vi } from "vitest";

const token = vi.fn<() => Promise<string | null>>();
vi.mock("@/lib/client-token", () => ({ getClientToken: () => token() }));

import {
  cachedReference,
  clearReferenceCache,
  clearReferenceCacheAfterWrite,
} from "@/lib/data/reference-cache";
import { holdPreload, takePreloaded } from "@/lib/data/preload-store";

describe("cachedReference", () => {
  beforeEach(() => {
    clearReferenceCache();
    vi.useRealTimers();
    token.mockReset().mockResolvedValue("a");
  });

  it("shares one request and gives each caller its own copy", async () => {
    const load = vi.fn(async () => [3, 1, 2]);
    const [first, second] = await Promise.all([cachedReference("k", load), cachedReference("k", load)]);
    first.sort();
    expect(second).toEqual([3, 1, 2]);
    expect(await cachedReference("k", load)).toEqual([3, 1, 2]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("never serves another account's list", async () => {
    await cachedReference("k", async () => "for a");
    token.mockResolvedValue("b");
    expect(await cachedReference("k", async () => "for b")).toBe("for b");
  });

  it("loads again after five minutes, after a failure, and when asked for a fresh copy", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(1);
    await expect(cachedReference("k", load)).rejects.toThrow("down");
    expect(await cachedReference("k", load)).toBe(1);
    await cachedReference("k", load, true);
    expect(load).toHaveBeenCalledTimes(3);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 5 * 60 * 1000 + 1);
    await cachedReference("k", load);
    expect(load).toHaveBeenCalledTimes(4);
    vi.restoreAllMocks();
    token.mockResolvedValue("a");
  });

  it.each([
    ["post", "/admin/packages", true],
    ["PUT", "/admin/class/123", true],
    ["patch", "admin/coaches/1", true],
    ["delete", "/admin/users/1", true],
    ["post", "/external/register-coach", true],
    ["get", "/admin/packages", false],
    ["post", "/admin/classScan", false],
    ["post", "/admin/mail/sync", false],
  ])("%s %s clears the lists: %s", async (method, url, clears) => {
    const load = vi.fn(async () => 1);
    await cachedReference("k", load);
    clearReferenceCacheAfterWrite(method, url);
    await cachedReference("k", load);
    expect(load).toHaveBeenCalledTimes(clears ? 2 : 1);
  });
});

describe("hover preloads", () => {
  it("are used once, and dropped after a write", async () => {
    const early = vi.fn(async () => "early");
    const normal = vi.fn(async () => "normal");
    holdPreload("p", early);
    expect(await takePreloaded("p", normal)).toBe("early");
    expect(await takePreloaded("p", normal)).toBe("normal");
    holdPreload("p", early);
    clearReferenceCacheAfterWrite("post", "/admin/classScan");
    expect(await takePreloaded("p", normal)).toBe("normal");
  });

  it("fall back to a normal load when the early request failed", async () => {
    holdPreload("p", async () => {
      throw new Error("offline");
    });
    expect(await takePreloaded("p", async () => "normal")).toBe("normal");
  });
});
