"use server";

import { revalidatePath } from "next/cache";
import { tms } from "@/lib/tms-api";
import { ApiError } from "@/core/api-error";
import { getApiErrorMessage } from "@/lib/utils/api-error-message";

/**
 * These are server actions: the API token is an HttpOnly cookie, readable only
 * on the server. They return results instead of throwing, because Next.js hides
 * thrown error messages from the client in production.
 */

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; code?: string };

function toFailure(error: unknown): { ok: false; message: string; code?: string } {
  const code =
    error instanceof ApiError && typeof error.context?.code === "string"
      ? (error.context.code as string)
      : undefined;
  return { ok: false, message: getApiErrorMessage(error), code };
}

export type CheckinOption = {
  key: string;
  type: "CLASS" | "PT" | "OPEN_GYM";
  scid?: string;
  title: string;
  startTime?: string;
};

export type CardDoor = "ENTRANCE" | "CLASS";

export type CheckinMember = { uid: string; name: string; phoneNumber?: string };

/** Response of a card scan, and of resolving an entry (same shape as SUCCESS). */
export type CardScanResult = {
  status: "SUCCESS" | "FAILED" | "AWAITING_CHOICE";
  member: CheckinMember;
  entryId?: string;
  /** Missing on a SUCCESS that only logged a pass (nothing charged); show `message`. */
  checkedInTo?: CheckinOption;
  options?: CheckinOption[];
  expiresAt?: string;
  /** True when nothing new was recorded (second tap, or already in open gym today). */
  repeat?: boolean;
  errorCode?: string;
  message?: string;
};

export type CheckinEntryStatus =
  | "RECORDED"
  | "PENDING_CLASS"
  | "AWAITING_CHOICE"
  | "UNANSWERED"
  | "CANCELLED"
  | "FAILED";

export type CheckinEntry = {
  entryId: string;
  member: CheckinMember;
  tappedAt: string;
  door?: CardDoor;
  status: CheckinEntryStatus;
  options: CheckinOption[];
  checkedInTo?: CheckinOption;
  resolvedBy?: "AUTO" | "MEMBER" | "STAFF";
  expiresAt?: string;
  errorCode?: string;
  message?: string;
};

export type AccessCard = {
  _id: string;
  code: string;
  status: "ACTIVE" | "REVOKED";
  issuedAt: string;
  revokedAt?: string;
  revokeReason?: string;
};

export async function scanAccessCard(
  code: string,
  locationId: string,
  door: CardDoor = "ENTRANCE",
): Promise<ActionResult<CardScanResult>> {
  try {
    const response = await tms.post("/admin/checkin/scan", {
      code,
      locationId,
      door,
    });
    revalidatePath("/dashboard/scans-monitor");
    return { ok: true, data: response.data.data as CardScanResult };
  } catch (error) {
    return toFailure(error);
  }
}

/** Card taps at a branch on a day (YYYY-MM-DD), newest first. */
export async function getCheckinEntries(
  locationId: string,
  date: string,
): Promise<ActionResult<CheckinEntry[]>> {
  try {
    const response = await tms.get("/admin/checkin/entries", {
      params: { locationId, date },
    });
    return { ok: true, data: (response.data.data ?? []) as CheckinEntry[] };
  } catch (error) {
    return toFailure(error);
  }
}

/** Staff pick an option for an AWAITING_CHOICE or UNANSWERED entry. */
export async function resolveCheckinEntry(
  entryId: string,
  key: string,
): Promise<ActionResult<CardScanResult>> {
  try {
    const response = await tms.post(`/admin/checkin/entries/${entryId}/resolve`, {
      key,
    });
    revalidatePath("/dashboard/scans-monitor");
    return { ok: true, data: response.data.data as CardScanResult };
  } catch (error) {
    return toFailure(error);
  }
}

/** Dismiss an entry without recording anything. */
export async function cancelCheckinEntry(
  entryId: string,
): Promise<ActionResult<null>> {
  try {
    await tms.post(`/admin/checkin/entries/${entryId}/cancel`);
    return { ok: true, data: null };
  } catch (error) {
    return toFailure(error);
  }
}

export async function getMemberAccessCards(
  uid: string,
): Promise<ActionResult<AccessCard[]>> {
  try {
    const response = await tms.get(`/admin/members/${uid}/access-cards`);
    return { ok: true, data: (response.data.data ?? []) as AccessCard[] };
  } catch (error) {
    return toFailure(error);
  }
}

/** Links a card by its number, or generates a code when `code` is empty. Revokes the old card. */
export async function issueMemberAccessCard(
  uid: string,
  code?: string,
): Promise<ActionResult<AccessCard>> {
  try {
    const trimmed = code?.trim();
    const response = await tms.post(
      `/admin/members/${uid}/access-cards`,
      trimmed ? { code: trimmed } : {},
    );
    return { ok: true, data: response.data.data as AccessCard };
  } catch (error) {
    return toFailure(error);
  }
}

export async function revokeAccessCard(
  cardId: string,
  reason?: string,
): Promise<ActionResult<AccessCard>> {
  try {
    const trimmed = reason?.trim();
    const response = await tms.delete(`/admin/access-cards/${cardId}`, {
      data: trimmed ? { reason: trimmed } : {},
    });
    return { ok: true, data: response.data.data as AccessCard };
  } catch (error) {
    return toFailure(error);
  }
}
