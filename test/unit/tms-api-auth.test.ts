import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InternalAxiosRequestConfig } from "axios";

const getToken = vi.fn<() => Promise<string | null>>();
vi.mock("@/lib/cookie", () => ({ getToken: vi.fn() }));
vi.mock("@/lib/session-token", () => ({ fetchSessionToken: () => getToken() }));

/** An adapter that only accepts `good`, recording the Authorization header of each call. */
function adapterAccepting(good: string, seen: (string | undefined)[]) {
  return async (config: InternalAxiosRequestConfig) => {
    const auth = config.headers?.Authorization as string | undefined;
    seen.push(auth);
    if (auth === `Bearer ${good}`) {
      return { data: { ok: true }, status: 200, statusText: "OK", headers: {}, config };
    }
    const error = Object.assign(new Error("Unauthorized"), {
      isAxiosError: true,
      config,
      response: { status: 401, data: { message: "Unauthorized" }, headers: {}, config, statusText: "" },
    });
    throw error;
  };
}

async function load() {
  vi.resetModules();
  const { tms } = await import("@/lib/tms-api");
  const tokens = await import("@/lib/client-token");
  return { tms, ...tokens };
}

describe("tms axios client auth", () => {
  beforeEach(() => getToken.mockReset());

  it("sends parallel requests with one token lookup", async () => {
    getToken.mockResolvedValue("tok");
    const { tms } = await load();
    const seen: (string | undefined)[] = [];
    tms.defaults.adapter = adapterAccepting("tok", seen);
    await Promise.all([tms.get("/a"), tms.get("/b"), tms.get("/c"), tms.get("/d")]);
    expect(getToken).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(Array(4).fill("Bearer tok"));
  });

  it("retries once with the new token after a 401 from a stale cached one", async () => {
    getToken.mockResolvedValueOnce("old").mockResolvedValue("new");
    const { tms } = await load();
    const seen: (string | undefined)[] = [];
    tms.defaults.adapter = adapterAccepting("new", seen);
    const res = await tms.get("/a");
    expect(res.data).toEqual({ ok: true });
    expect(seen).toEqual(["Bearer old", "Bearer new"]);
  });

  it("gives up (no loop) when the token really is invalid", async () => {
    getToken.mockResolvedValue("bad");
    const { tms } = await load();
    const seen: (string | undefined)[] = [];
    tms.defaults.adapter = adapterAccepting("other", seen);
    await expect(tms.get("/a")).rejects.toBeTruthy();
    expect(seen).toEqual(["Bearer bad"]);
  });
});
