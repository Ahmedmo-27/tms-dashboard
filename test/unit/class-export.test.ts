import { describe, expect, it } from "vitest";
import type { ClassDayData, ClassDetailData } from "@/lib/data/finance";
import { classWorkbook } from "@/components/finance/views/class-export";
import { buildXlsx, type XlsxSheet } from "@/components/finance/xlsx";

/** Reads the stored (uncompressed) zip that buildXlsx writes. */
function unzip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dec = new TextDecoder();
  const files = new Map<string, string>();
  let p = 0;
  while (view.getUint32(p, true) === 0x04034b50) {
    expect(view.getUint16(p + 8, true)).toBe(0);
    const size = view.getUint32(p + 18, true);
    const nameLen = view.getUint16(p + 26, true);
    const name = dec.decode(bytes.subarray(p + 30, p + 30 + nameLen));
    files.set(name, dec.decode(bytes.subarray(p + 30 + nameLen, p + 30 + nameLen + size)));
    p += 30 + nameLen + size;
  }
  expect(view.getUint32(p, true)).toBe(0x02014b50);
  return files;
}

const rowsOf = (sheets: XlsxSheet[], name: string) => {
  const s = sheets.find((x) => x.name === name);
  if (!s) throw new Error(`missing sheet ${name}; have ${sheets.map((x) => x.name).join(", ")}`);
  return s.rows;
};
const summaryValue = (sheets: XlsxSheet[], label: string) => rowsOf(sheets, "Summary").find((r) => r[0] === label)?.[1];

const purchase = (o: Partial<ClassDetailData["purchases"][number]>): ClassDetailData["purchases"][number] => ({
  id: Math.random().toString(36),
  date: "2026-11-02T10:00:00+02:00",
  memberName: "Member",
  phone: "",
  packageName: "Mat 8",
  amount: 3200,
  type: "NEW",
  refunded: false,
  paymentMethod: "Cash",
  coaches: ["Hana"],
  creditedSessionDate: "2026-11-01T18:00:00+02:00",
  creditedSessionId: null,
  ...o,
});

const data = {
  classTitle: "Mat Pilates",
  category: "STUDIO",
  range: { startDate: "2026-11-01", endDate: "2026-11-02" },
  attributionDays: 30,
  summary: {
    sessions: 2, hours: 2, coaches: 1, unassignedSessions: 0, booked: 5, attended: 4, attendanceRate: 80, fillRate: 25,
    packageUses: 2, attendedPackageUses: 2, packageValue: 800, dropIns: 3, attendedDropIns: 2, dropInRevenue: 950,
    uniqueMembers: 4, packagesBought: 3, newPackages: 2, renewals: 1, packageRevenue: 8000,
    uncreditedPurchases: 1, uncreditedRevenue: 1650, refundedPurchases: 0, totalRevenue: 9750,
  },
  coaches: [
    {
      coachId: "c1", name: "Hana", sessions: 2, coTaughtSessions: 0, hours: 2, booked: 5, attended: 4, capacity: 20,
      attendanceRate: 80, fillRate: 25, packageUses: 2, attendedPackageUses: 2, packageValue: 800, dropIns: 3,
      attendedDropIns: 2, dropInRevenue: 950, packagesBought: 3, newPackages: 2, renewals: 1, packageRevenue: 8000,
      totalRevenue: 9750, uniqueMembers: 4, packages: [{ name: "Mat 8", uses: 2 }],
    },
  ],
  sessions: [],
  days: [{
    date: "2026-11-01", sessions: 1, hours: 1, coaches: ["Hana"], booked: 5, attended: 4, attendanceRate: 80,
    packageUses: 2, attendedPackageUses: 2, dropIns: 3, attendedDropIns: 2, dropInRevenue: 950, packageValue: 800,
    packagesBought: 3, newPackages: 2, renewals: 1, packageRevenue: 8000, otherPurchases: 1, totalRevenue: 9750,
  }],
  purchases: [
    purchase({ memberName: "Nour", phone: "010-111", amount: 3200 }),
    purchase({ memberName: "Nour", phone: "010111", packageName: "MAT 8", amount: 2880 }),
    purchase({ memberName: "Salma", phone: "010222", type: "RENEWAL", amount: 1920 }),
    purchase({ memberName: "Laila", phone: "010333", packageName: "Old pack", amount: 1650, coaches: [], creditedSessionDate: null }),
  ],
} satisfies ClassDetailData;

const day: ClassDayData = {
  classTitle: "Mat Pilates",
  date: "2026-11-01",
  purchases: [],
  sessions: [{
    id: "s1", start: "2026-11-01T18:00:00+02:00", hours: 1, branch: "Zamalek", coaches: ["Hana"], capacity: 20,
    booked: 5, attended: 4, dropInRevenue: 950, packageValue: 800,
    attendees: [
      { name: "Nour", phone: "010111", kind: "PACKAGE", packageName: "Mat 8", attended: true, paidAmount: null, sessionValue: 400 },
      { name: "Salma", phone: "010222", kind: "PACKAGE", packageName: "Mat 8", attended: true, paidAmount: null, sessionValue: 400 },
      { name: "Nour", phone: "010111", kind: "DROP_IN", packageName: "Drop-in", attended: true, paidAmount: 450, sessionValue: null },
      { name: "Guest & <Co>", phone: "", kind: "NON_MEMBER", packageName: "Non-member drop-in", attended: true, paidAmount: 500, sessionValue: null },
      { name: "Mona", phone: "010444", kind: "DROP_IN", packageName: "Drop-in", attended: false, paidAmount: 0, sessionValue: null },
    ],
  }],
};

const packages = [
  { name: "Mat 8", branch: "Zamalek", category: "STUDIO", sessions: 8, expiry: "30 days", price: 3200, hidden: false },
  { name: "Mat 8", branch: "New Cairo", category: "STUDIO", sessions: 8, expiry: "30 days", price: 3000, hidden: false },
  { name: "Unrelated", branch: "Zamalek", category: "GYM", sessions: 1, expiry: "", price: 100, hidden: false },
];

describe("class export workbook", () => {
  const sheets = classWorkbook(data, { days: [day], packages, missingDays: [] });

  it("puts each kind of data on its own sheet", () => {
    expect(sheets.map((s) => s.name)).toEqual([
      "Summary", "Coaches", "Coach packages used", "Sessions", "Day by day", "People", "Attendance (who came)",
      "All bookings", "Drop-ins", "Payments (who paid)", "New packages", "Package prices", "Packages bought (all)",
      "Packages bought - linked", "Packages bought - not linked", "Packages bought by coach", "Package mix",
    ]);
  });

  it("counts people who attended once each, by phone", () => {
    expect(summaryValue(sheets, "People who booked")).toBe(4);
    expect(summaryValue(sheets, "People who attended")).toBe(3);
    expect(summaryValue(sheets, "Visits attended (all)")).toBe(4);
    expect(rowsOf(sheets, "Attendance (who came)")).toHaveLength(1 + 4);
    expect(rowsOf(sheets, "All bookings")).toHaveLength(1 + 5);
    const nour = rowsOf(sheets, "People").find((r) => r[0] === "Nour")!;
    expect(nour.slice(2, 8)).toEqual([2, 2, 100, 1, 1, 450]);
    expect(nour[11]).toBe("Yes");
  });

  it("counts people who got a new package, excluding renewals and not-linked purchases", () => {
    expect(summaryValue(sheets, "People who got a new package")).toBe(1);
    expect(summaryValue(sheets, "New packages bought (credited to a coach)")).toBe(2);
    expect(summaryValue(sheets, "New packages bought (not linked)")).toBe(1);
    expect(summaryValue(sheets, "New package sales (EGP)")).toBe(6080);
    expect(rowsOf(sheets, "New packages")).toHaveLength(1 + 3);
  });

  it("prices every drop-in", () => {
    expect(rowsOf(sheets, "Drop-ins").slice(1).map((r) => [r[4], r[8]])).toEqual([
      ["Guest & <Co>", 500],
      ["Nour", 450],
      ["Mona", 0],
    ]);
    expect(summaryValue(sheets, "Drop-ins booked")).toBe(3);
    expect(summaryValue(sheets, "Drop-ins that paid")).toBe(2);
    expect(summaryValue(sheets, "Lowest drop-in paid (EGP)")).toBe(450);
    expect(summaryValue(sheets, "Highest drop-in paid (EGP)")).toBe(500);
    expect(summaryValue(sheets, "Average drop-in paid (EGP)")).toBe(475);
  });

  it("lists each package's price, per branch, plus packages no longer in the list", () => {
    const rows = rowsOf(sheets, "Package prices").slice(1);
    expect(rows.map((r) => [r[0], r[1], r[5], r[6]])).toEqual([
      ["Mat 8", "New Cairo", 3000, 375],
      ["Mat 8", "Zamalek", 3200, 400],
      ["Old pack", "Not in package list", "", ""],
    ]);
    // "Mat 8" and "MAT 8" are the same package: 3 purchases, 2 bookings here.
    expect(rows[0].slice(8)).toEqual([3, 1920, 3200, 2666.67, 2, 2]);
  });

  it("leaves out booking sheets when days could not be fetched", () => {
    const names = classWorkbook(data).map((s) => s.name);
    expect(names).not.toContain("People");
    expect(names).not.toContain("Package prices");
    expect(names).toContain("New packages");
  });
});

describe("xlsx writer", () => {
  it("writes a valid workbook with numbers, escaped text and safe sheet names", () => {
    const files = unzip(
      buildXlsx([
        { name: "Summary", rows: [["Label", "Value"], ["Total", 12.5], ["Name", "Guest & <Co> \"x\""]] },
        { name: "A very long sheet name that is over 31 chars", rows: [["h"], ["نور"]] },
        { name: "summary", rows: [["dup"]] },
        { name: "Bad/name?", rows: [] },
      ]),
    );
    expect([...files.keys()]).toContain("xl/worksheets/sheet4.xml");
    const wb = files.get("xl/workbook.xml")!;
    expect(wb).toContain('name="Summary"');
    expect(wb).toContain('name="A very long sheet name that is "');
    expect(wb).toContain('name="summary 2"');
    expect(wb).toContain('name="Bad name "');
    const s1 = files.get("xl/worksheets/sheet1.xml")!;
    expect(s1).toContain('<c r="B2"><v>12.5</v></c>');
    expect(s1).toContain("Guest &amp; &lt;Co&gt; &quot;x&quot;");
    expect(s1).toContain('state="frozen"');
    expect(files.get("xl/worksheets/sheet2.xml")).toContain("نور");
  });
});
