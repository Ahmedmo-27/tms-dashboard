import { getClientToken } from "@/lib/client-token";
import { clearPreloads } from "./preload-store";

/**
 * Browser-side cache for lists that rarely change and that many screens load
 * again (packages, classes, coaches).
 *
 * Entries belong to the signed-in session, so switching account never shows the
 * previous user's lists. Any write to these resources clears everything (see
 * tms-api.ts). A colleague's edit shows up when the entry expires.
 *
 * Never use this for scans, payments or bookings: those must always be current.
 */
const TTL_MS = 5 * 60 * 1000;

const entries = new Map<string, { at: number; data: Promise<unknown> }>();

export async function cachedReference<T>(
  key: string,
  load: () => Promise<T>,
  /** Skip the saved copy, for screens that manage the list itself. */
  fresh = false
): Promise<T> {
  // On the server a module-level cache would be shared between users.
  if (typeof window === "undefined") return load();

  const token = await getClientToken().catch(() => null);
  const fullKey = `${token ?? ""}|${key}`;
  const hit = entries.get(fullKey);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) {
    // Copied because callers are free to sort or edit what they receive.
    return structuredClone(await hit.data) as T;
  }

  const data = load();
  const entry = { at: Date.now(), data };
  entries.set(fullKey, entry);
  data.catch(() => {
    if (entries.get(fullKey) === entry) entries.delete(fullKey);
  });
  return structuredClone(await data);
}

export function clearReferenceCache(): void {
  entries.clear();
}

const REFERENCE_WRITE = /^\/?(admin\/(packages|class|coaches|locations|users)|external\/register-coach)(\/|$)/;

/** Clears the lists after a successful write that can change them. */
export function clearReferenceCacheAfterWrite(method?: string, url?: string): void {
  if (!method || method.toLowerCase() === "get") return;
  clearPreloads();
  if (REFERENCE_WRITE.test((url ?? "").replace(/^\/?api\//, ""))) clearReferenceCache();
}
