/**
 * Hands data requested on hover to the page that opens next. Each result is used
 * once, within a few seconds, and dropped after any write, so it never shows
 * older data than loading the page normally would.
 */
const MAX_AGE_MS = 5000;

export const MEMBERS_PAGE_SIZE = 25;
export const MEMBERS_FIRST_PAGE = "members:first-page";
export const schedulePreloadKey = (date: string) => `schedule:${date}`;

const held = new Map<string, { at: number; data: Promise<unknown> }>();

export function holdPreload(key: string, load: () => Promise<unknown>): void {
  const current = held.get(key);
  if (current && Date.now() - current.at < MAX_AGE_MS) return;
  const data = load();
  data.catch(() => {});
  held.set(key, { at: Date.now(), data });
}

export async function takePreloaded<T>(key: string, load: () => Promise<T>): Promise<T> {
  const entry = held.get(key);
  held.delete(key);
  if (entry && Date.now() - entry.at < MAX_AGE_MS) {
    try {
      return (await entry.data) as T;
    } catch {
      // The early request failed; ask again.
    }
  }
  return load();
}

export function clearPreloads(): void {
  held.clear();
}
