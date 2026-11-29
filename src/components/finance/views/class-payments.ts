import type { ClassDayData } from "@/lib/data/finance";
import type { XlsxCell } from "../xlsx";

/** Who a payment row is, relative to the day it happened on. */
export type PaymentStatus =
  | "Existing package"
  | "New package today"
  | "Renewed today"
  | "Drop-in (member)"
  | "Drop-in (non-member)"
  | "Bought package, not in class today";

export type ClassPaymentRow = {
  date: string;
  /** Session start (ISO), or the purchase time for a package bought without booking this class that day. */
  time: string;
  branch: string;
  coaches: string[];
  name: string;
  phone: string;
  status: PaymentStatus;
  /** "Yes" when they already had an account / package before this day. */
  memberBefore: "Yes" | "No";
  packageName: string;
  attended: boolean | null;
  /** Money handed over that day: drop-in price, or the package price for a package bought that day. */
  paidToday: number;
  paymentMethod: string;
  /** What one session of their package is worth (package bookings only). */
  sessionValue: number | null;
  /** What this row adds to the day's "Total brought in": drop-in paid, or package value if attended. */
  countedInDayTotal: number;
  note: string;
};

const norm = (s: string) => s.trim().toLowerCase();
const digits = (s: string) => s.replace(/\D/g, "");

/**
 * One row per person per session (drop-ins and package bookings), plus packages bought that day
 * by people who did not book this class that day. Mirrors how the API counts each day:
 * - a drop-in with no recorded payment (WILL_PAY, not settled) counts as 0 until it is paid;
 * - package value counts only when the member came;
 * - "New package today" = a first-ever package for this class bought that day and used on it that day.
 */
export function classPaymentRows(days: ClassDayData[], coach = "all"): ClassPaymentRow[] {
  const rows: ClassPaymentRow[] = [];
  for (const day of days) {
    const sessions = coach === "all" ? day.sessions : day.sessions.filter((s) => s.coaches.includes(coach));
    const purchases = day.purchases.filter((p) => !p.refunded);
    const usedPurchase = new Set<string>();
    const sameBuyer = (p: (typeof purchases)[number], uid: string | undefined, phone: string, name: string) =>
      p.uid && uid ? p.uid === uid : (digits(p.phone) && digits(p.phone) === digits(phone)) || norm(p.memberName) === norm(name);

    for (const s of sessions) {
      for (const a of s.attendees) {
        const base = {
          date: day.date,
          time: String(s.start),
          branch: s.branch,
          coaches: s.coaches,
          name: a.name,
          phone: a.phone,
          attended: a.attended,
        };
        if (a.kind !== "PACKAGE") {
          const unpaid = a.paidAmount === null;
          const paid = a.paidAmount ?? 0;
          rows.push({
            ...base,
            status: a.kind === "DROP_IN" ? "Drop-in (member)" : "Drop-in (non-member)",
            memberBefore: a.kind === "DROP_IN" ? "Yes" : "No",
            packageName: "",
            paidToday: paid,
            paymentMethod: "",
            sessionValue: null,
            countedInDayTotal: paid,
            note: unpaid ? "Will pay: not paid yet, counted as 0 until settled" : "",
          });
          continue;
        }
        const bought = purchases.find(
          (p) => !usedPurchase.has(p.id) && norm(p.packageName) === norm(a.packageName) && sameBuyer(p, a.uid, a.phone, a.name),
        );
        if (bought) usedPurchase.add(bought.id);
        rows.push({
          ...base,
          status: !bought ? "Existing package" : bought.type === "RENEWAL" ? "Renewed today" : "New package today",
          memberBefore: !bought || bought.type === "RENEWAL" ? "Yes" : "No",
          packageName: a.packageName,
          paidToday: bought?.amount ?? 0,
          paymentMethod: bought?.paymentMethod ?? "",
          sessionValue: a.sessionValue,
          countedInDayTotal: a.attended ? (a.sessionValue ?? 0) : 0,
          note: bought ? "" : "Paid earlier for the package; nothing paid today",
        });
      }
    }

    // Packages for this class bought that day by people who didn't book it that day.
    for (const p of purchases) {
      if (usedPurchase.has(p.id)) continue;
      if (coach !== "all" && !p.coaches.includes(coach)) continue;
      rows.push({
        date: day.date,
        time: p.date,
        branch: "",
        coaches: p.coaches,
        name: p.memberName,
        phone: p.phone,
        status: "Bought package, not in class today",
        memberBefore: p.type === "RENEWAL" ? "Yes" : "No",
        packageName: p.packageName,
        attended: null,
        paidToday: p.amount,
        paymentMethod: p.paymentMethod,
        sessionValue: null,
        countedInDayTotal: 0,
        note: `${p.type === "RENEWAL" ? "Renewal" : "New"}; ${p.coaches.length ? `credited to ${p.coaches.join(", ")}` : "not linked to a coach"}`,
      });
    }
  }
  return rows.sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
}

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo" });
const day = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
const r2 = (n: number) => Math.round(n * 100) / 100;

export const PAYMENT_HEADER: XlsxCell[] = [
  "Date", "Day", "Time", "Coaches", "Name", "Phone", "Status", "Member before today", "Package",
  "Attended", "Paid today (EGP)", "Payment method", "Package session value (EGP)", "Counted in day total (EGP)", "Note",
];

export const paymentCells = (r: ClassPaymentRow): XlsxCell[] => [
  r.date, day(r.date), time(r.time), r.coaches.join(", "), r.name, r.phone, r.status, r.memberBefore, r.packageName,
  r.attended === null ? "" : r.attended ? "Yes" : "No", r2(r.paidToday), r.paymentMethod,
  r.sessionValue === null ? "" : r2(r.sessionValue), r2(r.countedInDayTotal), r.note,
];
