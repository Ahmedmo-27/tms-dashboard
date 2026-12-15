import { getToken } from "./cookie";

/**
 * Browser-side cache of the session token.
 *
 * `getToken` is a server action, so every call from the browser is a POST
 * round trip to the Next.js server — and Next.js runs server actions one at a
 * time. Calling it before every API request queued parallel requests behind
 * each other, which made every page with several requests slow.
 *
 * Instead, the browser asks once and reuses the answer for a short while.
 * Concurrent callers share one in-flight lookup. The cache is dropped on
 * login/logout, when the API answers 401, and when the tab comes back into
 * view (another tab may have switched account).
 *
 * This does not expose anything new: the server action already returned the
 * token to the browser on every request.
 *
 * On the server this module never caches: the cookie is per request, and a
 * module-level cache there would be shared between users.
 */

const TTL_MS = 60_000;

let cached: { token: string; at: number } | null = null;
let inFlight: Promise<string | null> | null = null;
let generation = 0;

const isBrowser = () => typeof window !== "undefined";

export async function getClientToken(): Promise<string | null> {
  if (!isBrowser()) return getToken();

  if (cached && Date.now() - cached.at < TTL_MS) return cached.token;
  if (inFlight) return inFlight;

  const startedAt = generation;
  const lookup = getToken()
    .then((token) => {
      // A clear() during the lookup means the answer may be stale; don't keep it.
      if (token && startedAt === generation) cached = { token, at: Date.now() };
      return token;
    })
    .finally(() => {
      if (inFlight === lookup) inFlight = null;
    });
  inFlight = lookup;
  return lookup;
}

/** Forget the cached token. Call on login, logout, or after a 401. */
export function clearClientToken(): void {
  generation += 1;
  cached = null;
  inFlight = null;
}

if (isBrowser()) {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") clearClientToken();
  });
}
