import { describe, expect, it } from "vitest";
import type { CoachUsageData, CoachUsageEntry } from "@/lib/data/finance";
import { coachWorkbook, type CoachCreditedPurchase } from "@/components/finance/views/coach-export";
import { buildXlsx, type XlsxSheet } from "@/components/finance/xlsx";

const rowsOf = (sheets: XlsxSheet[], name: string) => {
  const s = sheets.find((x) => x.name === name);
  if (!s) throw new Error(`missing sheet ${name}; have ${sheets.map((x) => x.name).join(", ")}`);
  return s.rows;
};
const summaryValue = (sheets: XlsxSheet[], label: string) => rowsOf(sheets, "Summary").find((r) => r[0] === label)?.[1];

let n = 0;
const entry = (o: Partial<CoachUsageEntry>): CoachUsageEntry => ({
  id: `e${++n}`,
  date: "2026-11-01T18:00:00+02:00",
  type: "CLASS",
  source: "Class booking",
  sessionId: "s1",
  classTitle: "Mat Pilates",
  category: "STUDIO",
  memberId: null,
  memberName: "Member",
  phone: "",
  packageName: "Mat 8",
  packageCategory: "STUDIO",
  coachCount: 1,
  isDropIn: false,
  attended: true,
  sessionValue: 400,
  valueSource: "paid",
  packagePrice: 3200,
  packageSessions: 8,
  branch: "Zamalek",
  ...o,
});
const dropIn = (o: Partial<CoachUsageEntry>) =>
  entry({ isDropIn: true, packageName: "Drop-in", sessionValue: 450, packagePrice: null, packageSessions: null, ...o });

const data: CoachUsageData = {
  coach: { id: "c1", name: "Hana" },
  range: { startDate: "2026-11-01", endDate: "2026-11-30" },
  summary: {
    classSessions: 2, ptSessions: 1, totalSessions: 3, classHours: 2, individualSessions: 2, groupSessions: 1,
    totalBookings: 7, packageUses: 4, attendedPackageUses: 3, dropIns: 3, attendedDropIns: 2, dropInRevenue: 950,
    uniqueMembers: 5, uniquePackages: 2, estimatedValue: 1200,
  },
  coCoaches: [{ coachId: "c2", name: "Randa", sessions: 1 }],
  byClass: [
    {
      classTitle: "Mat Pilates", category: "STUDIO", sessions: 2, coTaughtSessions: 1, hours: 2, booked: 6, attended: 5,
      attendanceRate: 83.3, packageUses: 3, attendedPackageUses: 2, packageValue: 800, dropIns: 3, dropInRevenue: 950,
      packagesBought: 3, newPackages: 2, renewals: 1, packageRevenue: 6000, totalRevenue: 7750, uniqueMembers: 5,
    },
  ],
  byPackage: [
    { packageName: "Mat 8", category: "STUDIO", uses: 3, attended: 2, members: 2, value: 800 },
    { packageName: "PT 10", category: "PT", uses: 1, attended: 1, members: 1, value: 400 },
  ],
  byMember: [],
  entries: [
    entry({ memberName: "Nour", phone: "010111" }),
    entry({ memberName: "Salma", phone: "010222", attended: false }),
    dropIn({ memberName: "Nour", phone: "010-111" }),
    dropIn({ memberName: "Guest", source: "Non-member booking", packageName: "Non-member drop-in", sessionValue: 500 }),
    dropIn({ memberName: "Mona", phone: "010444", attended: false, sessionValue: 0 }),
    entry({ sessionId: "s2", date: "2026-11-02T18:00:00+02:00", memberName: "Salma", phone: "010222", coachCount: 2 }),
    entry({ type: "PT", sessionId: null, source: "PT check-in", classTitle: "PT", category: "PT", packageName: "PT 10", memberName: "Laila", phone: "010555" }),
  ],
};

const credited = (o: Partial<CoachCreditedPurchase>): CoachCreditedPurchase => ({
  id: `p${++n}`, date: "2026-11-03T10:00:00+02:00", memberName: "Nour", phone: "010111", packageName: "Mat 8", amount: 3200,
  type: "NEW", refunded: false, paymentMethod: "Cash", coaches: ["Hana"], creditedSessionDate: "2026-11-01T18:00:00+02:00",
  creditedSessionId: "s1", classTitle: "Mat Pilates", ...o,
});

describe("coach export workbook", () => {
  const sheets = coachWorkbook(data, {
    purchases: [
      credited({}),
      credited({ memberName: "Salma", phone: "010222", amount: 2800, coaches: ["Hana", "Randa"] }),
      credited({ memberName: "Laila", phone: "010555", type: "RENEWAL", packageName: "Old pack", amount: 1650 }),
    ],
    missingClasses: [],
    packages: [{ name: "Mat 8", branch: "Zamalek", category: "STUDIO", sessions: 8, expiry: "30 days", price: 3200, hidden: false }],
  });

  it("puts each kind of data on its own sheet", () => {
    expect(sheets.map((s) => s.name)).toEqual([
      "Summary", "By class", "Sessions", "People", "Attendance (who came)", "All bookings", "Drop-ins", "PT sessions",
      "By package", "Co-coaches", "New packages", "Packages bought (credited)", "Package prices",
    ]);
  });

  it("counts people and visits", () => {
    expect(summaryValue(sheets, "People who booked")).toBe(5);
    expect(summaryValue(sheets, "People who attended")).toBe(4);
    expect(summaryValue(sheets, "Visits attended (all)")).toBe(5);
    expect(summaryValue(sheets, "  with a package")).toBe(3);
    expect(summaryValue(sheets, "  as a member drop-in")).toBe(1);
    expect(summaryValue(sheets, "  as a non-member drop-in")).toBe(1);
    expect(rowsOf(sheets, "Attendance (who came)")).toHaveLength(1 + 5);
    expect(rowsOf(sheets, "All bookings")).toHaveLength(1 + 7);
    expect(rowsOf(sheets, "Sessions")).toHaveLength(1 + 3);
  });

  it("prices drop-ins", () => {
    expect(rowsOf(sheets, "Drop-ins").slice(1).map((r) => [r[4], r[6], r[8]])).toEqual([
      ["Guest", "Non-member drop-in", 500],
      ["Nour", "Drop-in", 450],
      ["Mona", "Drop-in", 0],
    ]);
    expect(summaryValue(sheets, "Drop-ins that paid")).toBe(2);
    expect(summaryValue(sheets, "Average drop-in paid (EGP)")).toBe(475);
  });

  it("lists new packages credited to the coach, splitting shared ones", () => {
    expect(summaryValue(sheets, "People who got a new package")).toBe(2);
    expect(summaryValue(sheets, "New package sales, coach's share (EGP)")).toBe(4600);
    expect(summaryValue(sheets, "Packages bought")).toBe(3);
    expect(rowsOf(sheets, "New packages").slice(1).map((r) => [r[2], r[8]])).toEqual([
      ["Nour", 3200],
      ["Salma", 1400],
    ]);
    const nour = rowsOf(sheets, "People").find((r) => r[0] === "Nour")!;
    expect(nour.slice(2, 8)).toEqual([2, 2, 100, 1, 1, 450]);
    expect(nour[12]).toBe("Yes");
  });

  it("prices each package", () => {
    const rows = rowsOf(sheets, "Package prices").slice(1);
    expect(rows.map((r) => [r[0], r[1], r[5], r[6]])).toEqual([
      ["Mat 8", "Zamalek", 3200, 400],
      ["PT 10", "Not in package list", "", 400],
      ["Old pack", "Not in package list", "", ""],
    ]);
  });

  it("still exports without the extra data, and the file builds", () => {
    const plain = coachWorkbook(data);
    expect(plain.map((s) => s.name)).not.toContain("New packages");
    expect(plain.map((s) => s.name)).not.toContain("Package prices");
    expect(buildXlsx(sheets).length).toBeGreaterThan(1000);
  });
});
