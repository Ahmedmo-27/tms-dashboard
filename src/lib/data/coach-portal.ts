import type { AxiosInstance } from "axios";
import type {
  CoachMeDto,
  DeductionHistoryItemDto,
  ClientAttendanceItemDto,
  TodaySummaryDto,
  PtAchievementParams,
  PtAchievementReport,
  MyShadowChecklistDto,
  PtShadowLogDto,
} from "@/types/coach.types";
import type { CoachNotification } from "@/lib/store/features/coachSlice";
import { tms } from "@/lib/tms-api";

export async function getCoachMe(api: AxiosInstance): Promise<CoachMeDto> {
  const res = await api.get("/api/coach/me");
  return res.data.data as CoachMeDto;
}

export async function getCoachToday(api: AxiosInstance): Promise<TodaySummaryDto> {
  const res = await api.get("/api/coach/today");
  return res.data.data as TodaySummaryDto;
}

export async function getCoachNotifications(
  api: AxiosInstance
): Promise<CoachNotification[]> {
  const res = await api.get("/api/coach/notifications");
  return (res.data.data?.notifications ?? []) as CoachNotification[];
}

export async function markCoachNotificationsRead(api: AxiosInstance): Promise<void> {
  await api.patch("/api/coach/notifications/read");
}

export async function changeCoachPassword(
  api: AxiosInstance,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  await api.post("/api/coach/auth/change-password", {
    currentPassword,
    newPassword,
  });
}

export async function getCoachDeductions(
  api: AxiosInstance,
  memberId: string
): Promise<DeductionHistoryItemDto[]> {
  const res = await api.get(`/api/coach/clients/${memberId}/deductions`);
  return (res.data.data?.deductions ?? []) as DeductionHistoryItemDto[];
}

export async function getCoachClientAttendance(
  api: AxiosInstance,
  memberId: string
): Promise<ClientAttendanceItemDto[]> {
  const res = await api.get(`/api/coach/clients/${memberId}/attendance`);
  return (res.data.data?.attendance ?? []) as ClientAttendanceItemDto[];
}

function ptAchievementQuery(params: PtAchievementParams): Record<string, string> {
  const clean: Record<string, string> = { filterType: params.filterType };
  if (params.date) clean.date = params.date;
  if (params.month) clean.month = params.month;
  if (params.startDate) clean.startDate = params.startDate;
  if (params.endDate) clean.endDate = params.endDate;
  if (params.coachId) clean.coachId = params.coachId;
  if (params.ptType) clean.ptType = params.ptType;
  return clean;
}

export async function getPtAchievementReport(
  api: AxiosInstance,
  params: PtAchievementParams
): Promise<PtAchievementReport> {
  const res = await api.get("/api/coach/managing/pt-achievement", {
    params: ptAchievementQuery(params),
  });
  return res.data.data as PtAchievementReport;
}

/** Staff/management PT Reports — same payload as the coach managing endpoint. */
export async function getStaffPtAchievementReport(
  params: PtAchievementParams
): Promise<PtAchievementReport> {
  const res = await tms.get("/admin/pt-achievement", {
    params: ptAchievementQuery(params),
  });
  return res.data.data as PtAchievementReport;
}

export async function getMyShadowChecklist(api: AxiosInstance): Promise<MyShadowChecklistDto> {
  const res = await api.get("/api/coach/shadow/my-checklist");
  return res.data.data as MyShadowChecklistDto;
}

export async function markClassShadowAttendance(
  api: AxiosInstance,
  scheduledClassId: string,
  attended: boolean,
  notes?: string,
  shadowCoachId?: string
) {
  const res = await api.patch(`/api/coach/classes/${scheduledClassId}/shadow-attendance`, {
    attended,
    notes,
    shadowCoachId,
  });
  return res.data.data;
}

export async function updateShadowCoachCategory(
  api: AxiosInstance,
  coachId: string,
  shadowCategory: string
) {
  const res = await api.patch(`/api/coach/managing/shadow-coaches/${coachId}/category`, {
    shadowCategory,
  });
  return res.data.data;
}

export async function getPtShadowCoaches(
  api: AxiosInstance
): Promise<{ coachId: string; coachName: string; phoneNumber?: string; shadowCategory: string }[]> {
  const res = await api.get("/api/coach/pt-shadow-coaches");
  return res.data?.data ?? [];
}

export async function getPtShadowClients(
  api: AxiosInstance,
  search?: string
): Promise<{ memberId: string; name: string; phoneNumber?: string }[]> {
  const res = await api.get("/api/coach/pt-shadow-clients", {
    params: search ? { search } : undefined,
  });
  return res.data?.data ?? [];
}

export async function getPtShadowLogs(
  api: AxiosInstance,
  params?: { shadowCoachId?: string; clientId?: string }
): Promise<PtShadowLogDto[]> {
  const res = await api.get("/api/coach/pt-shadow-logs", { params });
  return res.data?.data ?? [];
}

export async function createPtShadowLog(
  api: AxiosInstance,
  payload: {
    shadowCoachId: string;
    clientId: string;
    sessionDate: string;
    hours: number;
    notes?: string;
  }
): Promise<PtShadowLogDto> {
  const res = await api.post("/api/coach/pt-shadow-logs", payload);
  return res.data?.data as PtShadowLogDto;
}

export async function deletePtShadowLog(api: AxiosInstance, logId: string) {
  const res = await api.delete(`/api/coach/pt-shadow-logs/${logId}`);
  return res.data?.data;
}
