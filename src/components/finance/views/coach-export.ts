import type { ClassDetailPurchase, CoachUsageData, CoachUsageEntry } from "@/lib/data/finance";
import { formatDateTime } from "../format";
import { segmentLabel } from "../labels";
import type { XlsxCell, XlsxSheet } from "../xlsx";
import { money, packagePriceRows, pct, personKey, stats, type ClassExportPackage } from "./class-export";

/** A package purchase credited to this coach, with the class it was credited through. */
export type CoachCreditedPurchase = ClassDetailPurchase & { classTitle: string };

/** Data loaded only for the export. */
export type CoachExportExtra = {
  /** Purchases credited to this coach, from each class they taught. */
  purchases?: CoachCreditedPurchase[];
  /** Classes whose purchases could not be loaded. */
  missingClasses?: string[];
  packages?: ClassExportPackage[];
};

const dayName = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", timeZone: "Africa/Cairo" });
const isNonMember = (e: CoachUsageEntry) => e.source === "Non-member booking";
const bookedWith = (e: CoachUsageEntry) =>
  !e.isDropIn ? "Package" : isNonMember(e) ? "Non-member drop-in" : e.type === "PT" ? "PT drop-in" : "Drop-in";
const valueBasis = (e: CoachUsageEntry) =>
  e.valueSource === "paid" ? (e.isDropIn ? "Drop-in paid" : "Price the member paid") : e.valueSource === "list" ? "Package list price" : "";

/** Everything on the coach page, one kind of data per sheet. */
export function coachWorkbook(data: CoachUsageData, extra: CoachExportExtra = {}): XlsxSheet[] {
  const s = data.summary;
  const entries = [...data.entries].sort(
    (a, b) => a.date.localeCompare(b.date) || Number(b.attended) - Number(a.attended) || a.memberName.localeCompare(b.memberName),
  );
  const attended = entries.filter((e) => e.attended);
  const dropIns = entries.filter((e) => e.isDropIn);
  const paidDropIns = dropIns.filter((e) => (e.sessionValue ?? 0) > 0);
  const dropInPaid = stats(paidDropIns.map((e) => e.sessionValue ?? 0));
  const byClass = data.byClass ?? [];
  const purchases = [...(extra.purchases ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const newPurchases = purchases.filter((p) => p.type === "NEW");
  const share = (p: CoachCreditedPurchase) => p.amount / Math.max(1, p.coaches.length);
  const sumBy = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((t, x) => t + f(x), 0);

  // ---- Summary ----
  const summary: XlsxCell[][] = [
    ["Coach", data.coach.name],
    ["From", data.range.startDate],
    ["To", data.range.endDate],
    ["Exported at", formatDateTime(new Date())],
    [],
    ["Sessions"],
    ["Total sessions", s.totalSessions],
    ["Class sessions", s.classSessions],
    ["PT sessions", s.ptSessions],
    ["Individual sessions (solo classes + PT)", s.individualSessions ?? ""],
    ["Group sessions (shared with another coach)", s.groupSessions ?? ""],
    ["Class hours", s.classHours],
    [],
    ["People"],
    ["People who booked", new Set(entries.map((e) => personKey(e.memberName, e.phone))).size],
    ["People who attended", new Set(attended.map((e) => personKey(e.memberName, e.phone))).size],
    ["Bookings", s.totalBookings],
    ["Visits attended (all)", attended.length],
    ["  with a package", attended.filter((e) => !e.isDropIn).length],
    ["  as a member drop-in", attended.filter((e) => e.isDropIn && !isNonMember(e)).length],
    ["  as a non-member drop-in", attended.filter(isNonMember).length],
    [],
    ["Package bookings"],
    ["Package bookings", s.packageUses],
    ["Package bookings attended", s.attendedPackageUses],
    ["Different packages used", s.uniquePackages],
    ["Package session value (EGP)", money(s.estimatedValue)],
    [],
    ["Drop-in prices"],
    ["Drop-ins booked", s.dropIns],
    ["Drop-ins attended", s.attendedDropIns],
    ["Drop-ins that paid", paidDropIns.length],
    ["Drop-in money (EGP)", money(s.dropInRevenue ?? sumBy(paidDropIns, (e) => e.sessionValue ?? 0))],
    ["Lowest drop-in paid (EGP)", money(dropInPaid?.min)],
    ["Highest drop-in paid (EGP)", money(dropInPaid?.max)],
    ["Average drop-in paid (EGP)", money(dropInPaid?.avg)],
  ];
  const dropInPrices = new Map<number, number>();
  for (const e of paidDropIns) dropInPrices.set(e.sessionValue ?? 0, (dropInPrices.get(e.sessionValue ?? 0) ?? 0) + 1);
  summary.push(...[...dropInPrices.entries()].sort((a, b) => b[1] - a[1]).map(([price, n]): XlsxCell[] => [`  drop-ins at EGP ${price}`, n]));
  if (byClass.length || extra.purchases) {
    summary.push(
      [],
      ["Packages bought (credited to this coach)"],
      ["Packages bought", byClass.length ? sumBy(byClass, (r) => r.packagesBought) : purchases.length],
      ["New", byClass.length ? sumBy(byClass, (r) => r.newPackages) : newPurchases.length],
      ["Renewals", byClass.length ? sumBy(byClass, (r) => r.renewals) : purchases.length - newPurchases.length],
      ["Package sales (EGP)", money(byClass.length ? sumBy(byClass, (r) => r.packageRevenue) : sumBy(purchases, share))],
    );
    if (extra.purchases) {
      summary.push(
        ["People who got a new package", new Set(newPurchases.map((p) => personKey(p.memberName, p.phone))).size],
        ["New package sales, coach's share (EGP)", money(sumBy(newPurchases, share))],
      );
    }
  }
  if (byClass.length) {
    summary.push(
      [],
      ["Total"],
      ["Total brought in, all classes (EGP)", money(sumBy(byClass, (r) => r.totalRevenue))],
      ["  = Drop-in revenue", money(sumBy(byClass, (r) => r.dropInRevenue))],
      ["  + Package value used", money(sumBy(byClass, (r) => r.packageValue))],
      ["  + Package sales", money(sumBy(byClass, (r) => r.packageRevenue))],
    );
  }
  if (extra.missingClasses?.length) summary.push([], ["Classes whose purchases could not be loaded", extra.missingClasses.join(", ")]);

  // ---- Per class ----
  const byClassRows: XlsxCell[][] = [
    [
      "Class", "Type", "Sessions", "Co-taught sessions", "Hours", "Booked", "Attended", "Show-up %",
      "Package bookings", "Package bookings attended", "Package value used (EGP)", "Drop-ins", "Drop-in revenue (EGP)",
      "Packages bought", "New", "Renewals", "Package sales (EGP)", "Total brought in (EGP)", "Members",
    ],
    ...[...byClass]
      .sort((a, b) => b.sessions - a.sessions)
      .map((r) => [
        r.classTitle, segmentLabel(r.category), r.sessions, r.coTaughtSessions, r.hours, r.booked, r.attended, pct(r.attendanceRate),
        r.packageUses, r.attendedPackageUses, money(r.packageValue), r.dropIns, money(r.dropInRevenue),
        r.packagesBought, r.newPackages, r.renewals, money(r.packageRevenue), money(r.totalRevenue), r.uniqueMembers,
      ]),
  ];

  // ---- Per session ----
  const sessions = new Map<string, CoachUsageEntry[]>();
  for (const e of entries) {
    const k = e.sessionId ?? e.id;
    sessions.set(k, [...(sessions.get(k) ?? []), e]);
  }
  const sessionRows: XlsxCell[][] = [
    [
      "Date & time", "Day", "Session", "Type", "Kind", "Branch", "Coaches on session", "Format", "Booked", "Attended",
      "Package bookings", "Drop-ins", "Drop-in paid (EGP)", "Package value attended (EGP)",
    ],
    ...[...sessions.values()].map((rows) => {
      const e = rows[0];
      const drops = rows.filter((r) => r.isDropIn);
      return [
        formatDateTime(e.date), dayName(e.date), e.classTitle, segmentLabel(e.category), e.type === "PT" ? "PT" : "Class", e.branch,
        e.coachCount ?? 1, (e.coachCount ?? 1) > 1 ? "Group" : "Individual", rows.length, rows.filter((r) => r.attended).length,
        rows.length - drops.length, drops.length, money(sumBy(drops, (r) => r.sessionValue ?? 0)),
        money(sumBy(rows.filter((r) => !r.isDropIn && r.attended), (r) => r.sessionValue ?? 0)),
      ];
    }),
  ];

  // ---- Bookings ----
  const bookingHeader = [
    "Date & time", "Day", "Session", "Type", "Branch", "Coaches on session", "Member", "Phone", "Booked with", "Package",
    "Attended", "Drop-in paid (EGP)", "Package price paid (EGP)", "Sessions in package", "Session value (EGP)", "Value basis", "Source",
  ];
  const bookingRow = (e: CoachUsageEntry): XlsxCell[] => [
    formatDateTime(e.date), dayName(e.date), e.classTitle, segmentLabel(e.category), e.branch, e.coachCount ?? 1,
    e.memberName, e.phone, bookedWith(e), e.isDropIn ? "" : e.packageName, e.attended ? "Yes" : "No",
    e.isDropIn ? money(e.sessionValue ?? 0) : "", e.isDropIn ? "" : money(e.packagePrice), e.isDropIn ? "" : (e.packageSessions ?? ""),
    e.isDropIn ? "" : money(e.sessionValue), valueBasis(e), e.source,
  ];

  // ---- People ----
  type Person = {
    name: string; phone: string; booked: number; attended: number; pkg: number; drop: number; paid: number;
    packages: Set<string>; classes: Set<string>; first: string; last: string; newPkgs: string[]; renewals: number;
  };
  const people = new Map<string, Person>();
  const person = (name: string, phone: string) => {
    const k = personKey(name, phone);
    let p = people.get(k);
    if (!p) {
      p = { name, phone, booked: 0, attended: 0, pkg: 0, drop: 0, paid: 0, packages: new Set(), classes: new Set(), first: "", last: "", newPkgs: [], renewals: 0 };
      people.set(k, p);
    }
    return p;
  };
  for (const e of entries) {
    const p = person(e.memberName, e.phone);
    p.booked++;
    p.classes.add(e.classTitle);
    if (e.attended) {
      p.attended++;
      if (!p.first || e.date < p.first) p.first = e.date;
      if (e.date > p.last) p.last = e.date;
    }
    if (e.isDropIn) {
      p.drop++;
      p.paid += e.sessionValue ?? 0;
    } else {
      p.pkg++;
      p.packages.add(e.packageName);
    }
  }
  for (const pu of purchases) {
    const p = person(pu.memberName, pu.phone);
    if (pu.type === "NEW") p.newPkgs.push(pu.packageName);
    else p.renewals++;
  }
  const peopleRows: XlsxCell[][] = [
    [
      "Name", "Phone", "Booked", "Attended", "Show-up %", "With a package", "Drop-ins", "Drop-ins paid (EGP)", "Packages used",
      "Classes", "First attended", "Last attended", "Got a new package", "New packages bought", "Renewals",
    ],
    ...[...people.values()]
      .sort((a, b) => b.attended - a.attended || a.name.localeCompare(b.name))
      .map((p) => [
        p.name, p.phone, p.booked, p.attended, p.booked ? pct((p.attended / p.booked) * 100) : "", p.pkg, p.drop, money(p.paid),
        [...p.packages].join(", "), [...p.classes].join(", "), p.first ? formatDateTime(p.first) : "", p.last ? formatDateTime(p.last) : "",
        p.newPkgs.length ? "Yes" : "No", p.newPkgs.join(", "), p.renewals,
      ]),
  ];

  // ---- Drop-ins ----
  const dropInRows: XlsxCell[][] = [
    ["Date & time", "Day", "Session", "Branch", "Member", "Phone", "Booked with", "Attended", "Paid (EGP)"],
    ...dropIns.map((e) => [
      formatDateTime(e.date), dayName(e.date), e.classTitle, e.branch, e.memberName, e.phone, bookedWith(e),
      e.attended ? "Yes" : "No", money(e.sessionValue ?? 0),
    ]),
  ];

  // ---- Purchases credited to this coach ----
  const purchaseHeader = [
    "Date", "Class", "Member", "Phone", "Package", "Type", "Full amount (EGP)", "Coaches credited", "Coach's share (EGP)",
    "Payment method", "Refunded", "Session credited",
  ];
  const purchaseRow = (p: CoachCreditedPurchase): XlsxCell[] => [
    formatDateTime(p.date), p.classTitle, p.memberName, p.phone, p.packageName, p.type === "RENEWAL" ? "Renewal" : "New",
    money(p.amount), p.coaches.join(", "), money(share(p)), p.paymentMethod, p.refunded ? "Yes" : "No",
    p.creditedSessionDate ? formatDateTime(p.creditedSessionDate) : "",
  ];

  const byPackageRows: XlsxCell[][] = [
    ["Package", "Category", "Bookings", "Attended", "Members", "Session value (EGP)"],
    ...[...data.byPackage]
      .sort((a, b) => b.uses - a.uses)
      .map((r) => [r.packageName, r.category ? segmentLabel(r.category) : "", r.uses, r.attended, r.members, money(r.value)]),
  ];
  const coCoachRows: XlsxCell[][] = [
    ["Co-coach", "Sessions together"],
    ...(data.coCoaches ?? []).map((c) => [c.name, c.sessions]),
  ];

  const sheets: XlsxSheet[] = [{ name: "Summary", rows: summary, header: false }];
  if (byClass.length) sheets.push({ name: "By class", rows: byClassRows });
  sheets.push(
    { name: "Sessions", rows: sessionRows },
    { name: "People", rows: peopleRows },
    { name: "Attendance (who came)", rows: [bookingHeader, ...attended.map(bookingRow)] },
    { name: "All bookings", rows: [bookingHeader, ...entries.map(bookingRow)] },
    { name: "Drop-ins", rows: dropInRows },
  );
  const pt = entries.filter((e) => e.type === "PT");
  if (pt.length) sheets.push({ name: "PT sessions", rows: [bookingHeader, ...pt.map(bookingRow)] });
  sheets.push({ name: "By package", rows: byPackageRows });
  if (data.coCoaches?.length) sheets.push({ name: "Co-coaches", rows: coCoachRows });
  if (extra.purchases) {
    sheets.push(
      { name: "New packages", rows: [purchaseHeader, ...newPurchases.map(purchaseRow)] },
      { name: "Packages bought (credited)", rows: [purchaseHeader, ...purchases.map(purchaseRow)] },
    );
  }
  if (extra.packages) {
    sheets.push({
      name: "Package prices",
      rows: packagePriceRows(
        entries.filter((e) => !e.isDropIn).map((e) => ({ name: e.packageName, attended: e.attended, sessionValue: e.sessionValue })),
        purchases.map((p) => ({ name: p.packageName, amount: p.amount })),
        data.byPackage.map((p) => p.packageName),
        extra.packages,
      ),
    });
  }
  return sheets;
}
