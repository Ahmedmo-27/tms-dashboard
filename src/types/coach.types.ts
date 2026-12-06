export interface ClientDto {
  memberId: string;
  name: string;
  email: string;
  phoneNumber: string;
  source: string[];
  activePackagesCount: number;
  remainingClasses: number | null;
  totalClasses?: number | null;
  daysUntilExpiry: number | null;
  nearestStartDate?: string | null;
  nearestExpiryDate: string | null;
}

export interface ActivePackageDto {
  pkgId: string;
  pkgStartDate: string;
  remainingClasses: number;
  totalClasses?: number | null;
}

export interface CalendarClientDto {
  memberId: string;
  name: string;
  phoneNumber: string;
  bookingMethod: string;
  activePackage: ActivePackageDto | null;
}

export type ShadowCoachCategory =
  | "FUNCTIONAL_TRAINING"
  | "STUDIO"
  | "PERSONAL_TRAINING"
  | "PRE_POST_NATAL";

export type ShadowTrackingMode = "checklist" | "attendance" | "pt_hours";

export interface PtShadowLogDto {
  _id: string;
  shadowCoachId: string;
  shadowCoachName?: string;
  leadCoachId: string;
  leadCoachName: string;
  clientId: string;
  clientName: string;
  sessionDate: string;
  hours: number;
  notes?: string;
  createdAt?: string;
}

export interface AttendedShadowClassDto {
  scheduledClassId: string;
  classTitle: string;
  category?: string;
  startTime: string;
  endTime: string;
  location?: string;
  leadCoaches?: string;
  confirmedAt?: string;
  confirmedByCoachName?: string;
  notes?: string;
}

export interface ShadowCoachRefDto {
  id: string;
  name: string;
  currentPhase: number;
  phaseLabel: string;
  shadowCategory?: ShadowCoachCategory;
  shadowCategoryLabel?: string;
  trackingMode?: ShadowTrackingMode;
}

export interface ShadowChecklistItemDto {
  key: string;
  title: string;
  description: string;
  isDone: boolean;
  markedAt?: string;
  markedByCoachName?: string;
  notes?: string;
}

export interface ShadowPhaseDto {
  phaseNumber: number;
  title: string;
  guideline: string;
  isUnlocked: boolean;
  isCompleted: boolean;
  completedAt?: string;
  checklist: ShadowChecklistItemDto[];
}

export interface ShadowCoachProgressDto {
  _id?: string;
  coachId: string;
  coachName?: string;
  phoneNumber?: string;
  shadowCategory?: ShadowCoachCategory;
  shadowCategoryLabel?: string;
  trackingMode?: ShadowTrackingMode;
  currentPhase: number;
  phaseLabel: string;
  status: "in_progress" | "completed_pending_review" | "promoted" | "graduated" | "retained";
  startDate: string;
  completedDate?: string;
  attendedClassesCount?: number;
  attendedClasses?: AttendedShadowClassDto[];
  totalPtHours?: number;
  totalPtSessions?: number;
  ptLogs?: PtShadowLogDto[];
  phases: any[];
  reviewedBy?: string;
  reviewedAt?: string;
  reviewDecision?: "promoted" | "retained";
  reviewNotes?: string;
}

export interface CurrentMonthProgressDto {
  phaseNumber: number;
  title: string;
  guidelines?: string;
  isPhaseComplete: boolean;
  totalCount: number;
  completedCount: number;
  progressPercent: number;
  checkedItems: ShadowChecklistItemDto[];
  remainingItems: ShadowChecklistItemDto[];
}

export interface AssignedShadowClassDto {
  scheduledClassId: string;
  classTitle: string;
  startTime: string;
  endTime: string;
  location?: string;
  leadCoaches?: string;
  status?: "today" | "upcoming" | "completed";
  shadowAttendanceConfirmed?: boolean;
  shadowAttendanceConfirmedAt?: string;
  shadowAttendanceConfirmedBy?: string;
}

export interface MyShadowChecklistDto {
  coachId: string;
  coachName?: string;
  phoneNumber?: string;
  userId?: string | null;
  shadowCategory?: ShadowCoachCategory;
  shadowCategoryLabel?: string;
  trackingMode?: ShadowTrackingMode;
  currentPhase: number;
  phaseLabel: string;
  status: "in_progress" | "completed_pending_review" | "graduated" | "retained";
  startDate: string;
  completedDate?: string;
  totalCount: number;
  completedCount: number;
  progressPercent: number;
  isAllComplete: boolean;
  canEvaluate: boolean;
  attendedClassesCount?: number;
  attendedClasses?: AttendedShadowClassDto[];
  totalPtHours?: number;
  totalPtSessions?: number;
  ptLogs?: PtShadowLogDto[];
  assignedClasses?: AssignedShadowClassDto[];
  reviewDecision?: "promoted" | "retained";
  reviewedAt?: string;
  reviewNotes?: string;
  phases: {
    phaseNumber: number;
    title: string;
    guidelines?: string;
    total: number;
    done: number;
    isPhaseComplete: boolean;
    checklist: {
      key: string;
      task?: string;
      title?: string;
      description?: string;
      isDone: boolean;
      completedAt?: string;
      completedByCoachName?: string;
      notes?: string;
    }[];
  }[];
  currentMonth: {
    phaseNumber: number;
    title: string;
    guidelines?: string;
    isPhaseComplete: boolean;
    totalCount: number;
    completedCount: number;
    progressPercent: number;
    checkedItems: {
      key: string;
      task?: string;
      title?: string;
      description?: string;
      isDone: boolean;
      completedAt?: string;
      completedByCoachName?: string;
      notes?: string;
    }[];
    remainingItems: {
      key: string;
      task?: string;
      title?: string;
      description?: string;
      isDone: boolean;
      completedAt?: string;
      completedByCoachName?: string;
      notes?: string;
    }[];
  };
}

export interface ShadowCoachSummaryDto {
  coachId: string;
  coachName: string;
  phoneNumber?: string;
  userId?: string;
  shadowCategory?: ShadowCoachCategory;
  shadowCategoryLabel?: string;
  trackingMode?: ShadowTrackingMode;
  currentPhase: number;
  phaseLabel: string;
  status: "in_progress" | "completed_pending_review" | "promoted" | "retained";
  startDate: string;
  completedDate?: string;
  completedCount: number;
  totalCount: number;
  progressPercent: number;
  isCompleted: boolean;
  canEvaluate: boolean;
  attendedClassesCount?: number;
  totalPtHours?: number;
  totalPtSessions?: number;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewDecision?: "promoted" | "retained";
  reviewNotes?: string;
}

export interface SessionDto {
  scheduledClassId: string;
  classTitle: string;
  category: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  location: string | null;
  coachName?: string;
  coachNames?: string;
  allCoachNames?: string;
  coaches?: { id: string; name: string }[];
  shadowCoach?: ShadowCoachRefDto | null;
  clients: CalendarClientDto[];
}

export interface DayDto {
  date: string;
  dayName: string;
  sessions: SessionDto[];
}

export interface ScheduleResponseDto {
  weekStart: string;
  weekEnd: string;
  days: DayDto[];
}

export interface CoachMeDto {
  name: string;
  email: string;
  phoneNumber: string;
  role?: string;
  branchName: string | null;
  branchLocation: string | null;
  hasPtSessions: boolean;
  hasScheduledClasses: boolean;
  scansCategories?: string[];
  canViewPtReports?: boolean;
}

export interface TodaySessionSummaryDto {
  scheduledClassId: string;
  classTitle: string;
  category: string;
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  coachName?: string;
  coachNames?: string;
  allCoachNames?: string;
  coaches?: { id: string; name: string }[];
  shadowCoach?: ShadowCoachRefDto | null;
}

export interface TodayPtAlertDto {
  memberId: string;
  name: string;
  remainingClasses: number;
  totalClasses?: number | null;
  daysUntilExpiry: number;
  packageName: string;
}

export interface TodaySummaryDto {
  nextSession: TodaySessionSummaryDto | null;
  todaySessions: TodaySessionSummaryDto[];
  scans: {
    successCount: number;
    failedCount: number;
    willPayCount: number;
  };
  tickets: { openCount: number };
  ptAlerts: TodayPtAlertDto[];
  unreadNotifications: number;
}

export interface DeductionHistoryItemDto {
  id: string;
  reason: string;
  sessionDate: string;
  classesRemainingAfter: number;
  totalClasses?: number | null;
  createdAt: string;
  pkgId?: string;
  packageName?: string;
  source?: string;
}

export interface ClientAttendanceItemDto {
  id: string;
  type: "PT" | "CLASS";
  title: string;
  date: string;
  method?: string;
  notes?: string;
  location?: string | null;
  pkgId?: string;
  scheduledClassId?: string;
  status?: string;
}

export type PtAchievementFilterType = "weekly" | "monthly" | "date";
export type PtTypeFilter = "all" | "mindspace" | "online";

export interface PtAchievementParams {
  filterType: PtAchievementFilterType;
  date?: string;      // yyyy-MM-dd (for weekly mode)
  month?: string;     // yyyy-MM (for monthly mode)
  startDate?: string; // yyyy-MM-dd (for date mode)
  endDate?: string;   // yyyy-MM-dd (for date mode)
  coachId?: string;
  ptType?: PtTypeFilter;
}

export interface CoachAchievementRow {
  coachId: string;
  coachName: string;
  sessions: number;
  scanSessions: number;
  deductionSessions: number;
  boughtPackages: number;
  boughtRevenue: number;
  activeClients: number;
  remainingSessions: number;
  lowBalanceClients: number;
  expiringSoon: number;
}

export interface BoughtPackageItem {
  paymentId: string;
  memberId: string | null;
  memberName: string;
  phone: string;
  packageName: string;
  packageId: string;
  amount: number;
  numberOfSessions: number;
  paymentDate: string;
  remainingSessions: number | null;
  packageStatus: string | null;
}

export interface DeliveredSessionItem {
  id: string;
  date: string;
  source: "SCAN" | "COACH_DEDUCTION";
  memberId: string;
  memberName: string;
  phone: string;
  packageName: string;
  reason?: string;
}

export interface ClientBalanceItem {
  memberId: string;
  memberName: string;
  phone: string;
  packageName: string;
  packageId: string;
  remainingSessions: number;
  pkgEndDate: string;
  status: string;
  daysUntilExpiry: number;
  isLowBalance: boolean;
  isExpiringSoon: boolean;
}

export interface ExpiringPackageItem {
  memberId: string;
  memberName: string;
  phone: string;
  coachId: string;
  coachName: string;
  packageName: string;
  packageId: string;
  remainingSessions: number;
  pkgEndDate: string;
  daysUntilExpiry: number;
  isLowBalance: boolean;
  isExpiringSoon: boolean;
  status: string;
}

export interface PtAchievementReport {
  range: { startDate: string; endDate: string; filterType: string; ptType?: PtTypeFilter };
  totals: {
    sessions: number;
    scanSessions: number;
    deductionSessions: number;
    boughtPackages: number;
    boughtRevenue: number;
    activeClients: number;
    remainingSessions: number;
    lowBalanceClients: number;
    expiringSoon: number;
  };
  coaches: CoachAchievementRow[];
  expiringSoonPackages?: ExpiringPackageItem[];
  selectedCoach?: {
    coachId: string;
    coachName: string;
    boughtPackages: BoughtPackageItem[];
    deliveredSessions: DeliveredSessionItem[];
    activeClients: ClientBalanceItem[];
  };
}
