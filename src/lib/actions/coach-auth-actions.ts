"use server";

import { tms } from "@/lib/tms-api";
import { getToken, deleteToken } from "@/lib/cookie";

export async function logoutCoachAction(): Promise<{ success: boolean }> {
  try {
    const token = await getToken();
    if (token) {
      try {
        await tms.get("/auth/logout");
      } catch {
        /* ignore server errors during logout */
      }
    }
  } finally {
    await deleteToken();
  }
  return { success: true };
}
