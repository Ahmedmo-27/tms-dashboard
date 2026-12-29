import { tms } from "@/lib/tms-api";
import { formatInTimeZone } from "date-fns-tz";
import { getScheduledClasses } from "./schedule";
import {
  parseScans,
  parseDailyAttendance,
} from "../utils/parsers/scans-parser";
import type {
  ClassContainerProps,
  ClassScan,
} from "@/components/ui/scans/class-container";

const toCairoDateString = (date: Date | string): string => {
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    return date.trim();
  }
  const dateObj = typeof date === "string" ? new Date(date) : date;
  return formatInTimeZone(dateObj, "Africa/Cairo", "yyyy-MM-dd");
};

export const getScans = async (date: Date | string, locationId?: string) => {
  try {
    const params: Record<string, string> = {
      date: toCairoDateString(date),
    };
    if (locationId) params.locationId = locationId;
    const response = await tms.get("/admin/schedule", { params });
    return response.data.data;
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export const getDailyAttendance = async (date: Date | string, locationId?: string) => {
  try {
    const params: Record<string, string> = {
      date: toCairoDateString(date),
      view: "slim",
    };
    if (locationId) params.locationId = locationId;
    const response = await tms.get("/admin/daily-attendance", { params });
    return response.data.data;
  } catch (error) {
    console.error(error);
    throw error;
  }
};

export async function fetchScansMonitorData(
  classDate: Date | string,
  checkInsDate: Date | string,
  locationId?: string
): Promise<{
  scans: ClassContainerProps[];
  dailyAttendance: { pt: ClassScan[]; openGym: ClassScan[] };
}> {
  const [scheduledClasses, dailyAttendanceRaw] = await Promise.all([
    getScheduledClasses(locationId, classDate),
    getDailyAttendance(checkInsDate, locationId),
  ]);

  const scans =
    scheduledClasses.length > 0 ? parseScans(scheduledClasses, classDate) : [];

  const dailyAttendance =
    dailyAttendanceRaw && dailyAttendanceRaw.length > 0
      ? parseDailyAttendance(dailyAttendanceRaw)
      : { pt: [], openGym: [] };

  return { scans, dailyAttendance };
}

/** One class of the day with its scans, or null when it is not on that day. */
export async function fetchClassScans(
  scid: string,
  classDate: Date | string,
  locationId?: string
): Promise<ClassContainerProps | null> {
  const classes = await getScheduledClasses(locationId, classDate, scid);
  return parseScans(classes, classDate).find((row) => row.classData._id === scid) ?? null;
}

/** The day's personal training and open gym check-ins. */
export async function fetchDayCheckIns(date: Date | string, locationId?: string) {
  const raw = await getDailyAttendance(date, locationId);
  return raw && raw.length > 0 ? parseDailyAttendance(raw) : { pt: [], openGym: [] };
}
