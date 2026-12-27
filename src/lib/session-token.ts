/** Reads the HttpOnly session cookie through middleware.ts, which answers without starting Next.js. */
export async function fetchSessionToken(): Promise<string | null> {
  const response = await fetch("/api/session", { cache: "no-store" });
  if (!response.ok) throw new Error(`Session lookup failed (${response.status})`);
  return ((await response.json()) as { token: string | null }).token;
}
