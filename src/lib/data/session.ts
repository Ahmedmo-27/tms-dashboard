import { getClientToken } from "@/lib/client-token";
import { isCoachRole, isStaffRole } from "@/lib/config/roles";
import { tms } from "@/lib/tms-api";
import type { CoachMeDto } from "@/types/coach.types";

export async function getAuthenticatedUser(): Promise<{
  role?: string;
  userId?: string;
  _id?: string;
  name?: string;
  [key: string]: unknown;
} | null> {
  try {
    const token = await getClientToken();
    if (!token) {
      return null;
    }
    const response = await tms.get("/auth/verifyToken");
    return response.data?.data?.user ?? response.data?.user ?? null;
  } catch {
    return null;
  }
}

export interface CoachSessionResult {
  token: string;
  coachId: string;
  name: string;
  email?: string;
  phoneNumber?: string;
  role?: string;
  branchName?: string | null;
  hasPtSessions: boolean;
  hasScheduledClasses: boolean;
  scansCategories?: string[];
  canViewPtReports?: boolean;
}

export type CoachSessionResolution =
  | { status: "coach"; session: CoachSessionResult }
  | { status: "staff"; role: string }
  | { status: "unauthenticated" };

export async function getCoachSession(): Promise<CoachSessionResolution> {
  try {
    const token = await getClientToken();
    if (!token) {
      return { status: "unauthenticated" };
    }

    // Verify token and retrieve user details
    const verifyRes = await tms.get("/auth/verifyToken");
    const user = verifyRes.data?.data?.user ?? verifyRes.data?.user;

    if (!user) {
      return { status: "unauthenticated" };
    }

    if (isStaffRole(user.role)) {
      return { status: "staff", role: user.role };
    }

    if (!isCoachRole(user.role)) {
      return { status: "unauthenticated" };
    }

    // Fetch coach profile & capabilities
    const meRes = await tms.get("/api/coach/me");
    const profile = meRes.data?.data as CoachMeDto;

    if (!profile) {
      return { status: "unauthenticated" };
    }

    return {
      status: "coach",
      session: {
        token,
        coachId: user._id || user.userId || "",
        name: profile.name || user.name || "Coach",
        email: profile.email || user.email,
        phoneNumber: profile.phoneNumber || user.phoneNumber,
        role: profile.role || user.role,
        branchName: profile.branchName ?? null,
        hasPtSessions: Boolean(profile.hasPtSessions),
        hasScheduledClasses: Boolean(profile.hasScheduledClasses),
        scansCategories: profile.scansCategories ?? [],
        canViewPtReports: Boolean(profile.canViewPtReports),
      },
    };
  } catch {
    return { status: "unauthenticated" };
  }
}
