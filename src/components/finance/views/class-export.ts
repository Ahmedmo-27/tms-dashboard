import type { ClassDayData, ClassDetailData } from "@/lib/data/finance";
import { formatDateTime } from "../format";
import type { XlsxCell, XlsxSheet } from "../xlsx";
import { classPaymentRows, PAYMENT_HEADER, paymentCells } from "./class-payments";

export const pct = (v: number | null | undefined) => (v === null || v === undefined ? "" : Math.round(v * 10) / 10);
export const money = (v: number | null | undefined) => (v === null || v === undefined ? "" : Math.round(v * 100) / 100);
export const weekday = (dateKey: string) =>
  new Date(`${dateKey}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });

/** A package as priced in the package list (one row per branch copy of a name). */
export type ClassExportPackage = {
  name: string;
  branch: string;
  category: string;
  sessions: number | null;
  expiry: string;
  price: number | null;
  hidden: boolean;
};

/** Data loaded only for the export: every day's bookings, and the package price list. */
export type ClassExportExtra = {
  days?: ClassDayData[];
  /** Days whose bookings could not be loaded. */
  missingDays?: string[];
  packages?: ClassExportPackage[];
};

const KIND: Record<string, string> = { PACKAGE: "Package", DROP_IN: "Drop-in", NON_MEMBER: "Non-member drop-in" };
export const personKey = (name: string, phone: string) =>
  phone && phone.replace(/\D/g, "") ? phone.replace(/\D/g, "") : `name:${name.trim().toLowerCase()}`;
export const stats = (xs: number[]) =>
  xs.length
    ? { min: Math.min(...xs), max: Math.max(...xs), avg: xs.reduce((a, b) => a + b, 0) / xs.length }
    : null;

/** Every piece of data on the class page, one kind per sheet. */
export function classWorkbook(data: ClassDetailData, extra: ClassExportExtra = {}): XlsxSheet[] {
  const s = data.summary;
  const total = s.totalRevenue ?? s.dropInRevenue + s.packageValue + s.packageRevenue;

  const summary: XlsxCell[][] = [
    ["Class", data.classTitle],
    ["Category", data.category],
    ["From", data.range.startDate],
    ["To", data.range.endDate],
    ["All history", data.allTime ? "Yes" : "No"],
    ["Exported at", formatDateTime(new Date())],
    [],
    ["Sessions & attendance"],
    ["Sessions", s.sessions],
    ["Hours", s.hours],
    ["Coaches", s.coaches],
    ["Sessions without a coach", s.unassignedSessions],
    ["Booked", s.booked],
    ["Attended", s.attended],
    ["Show-up %", pct(s.attendanceRate)],
    ["Fill %", pct(s.fillRate)],
    ["Unique members", s.uniqueMembers],
    [],
    ["Paid package bookings"],
    ["Paid package bookings", s.packageUses],
    ["Paid package bookings attended", s.attendedPackageUses],
    ["Package value used (EGP)", money(s.packageValue)],
    [],
    ["Drop-ins"],
    ["Drop-ins", s.dropIns],
    ["Drop-ins attended", s.attendedDropIns],
    ["Drop-in revenue (EGP)", money(s.dropInRevenue)],
    [],
    ["Packages bought (credited to a coach)"],
    ["Packages bought", s.packagesBought],
    ["New", s.newPackages],
    ["Renewals", s.renewals],
    ["Package sales (EGP)", money(s.packageRevenue)],
    ["Refunded purchases", s.refundedPurchases],
    [],
    ["Not linked to a coach"],
    ["Purchases not linked", s.uncreditedPurchases],
    ["Not linked revenue (EGP)", money(s.uncreditedRevenue)],
    [],
    ["Total"],
    ["Total brought in (EGP)", money(total)],
    ["  = Drop-in revenue", money(s.dropInRevenue)],
    ["  + Package value used", money(s.packageValue)],
    ["  + Package sales", money(s.packageRevenue)],
    [],
    ["How packages bought are counted"],
    [
      `A paid package that opens this class goes to the coach of the member's last ${data.classTitle} session in the ${data.attributionDays} days before buying (or the first one after, if they bought first). Renewal = the member had paid for a package that opens this class before; otherwise New. A co-taught session counts for each coach on it; its money is split between them.`,
    ],
  ];

  const coaches: XlsxCell[][] = [
    [
      "Coach", "Sessions", "Co-taught sessions", "Hours", "Capacity", "Booked", "Attended", "Show-up %", "Fill %",
      "Paid package bookings", "Paid package bookings attended", "Package value used (EGP)",
      "Drop-ins", "Drop-ins attended", "Drop-in revenue (EGP)",
      "Packages bought", "New", "Renewals", "Package sales (EGP)", "Total brought in (EGP)", "Members",
    ],
    ...data.coaches.map((r) => [
      r.name, r.sessions, r.coTaughtSessions, r.hours, r.capacity, r.booked, r.attended, pct(r.attendanceRate), pct(r.fillRate),
      r.packageUses, r.attendedPackageUses, money(r.packageValue),
      r.dropIns, r.attendedDropIns, money(r.dropInRevenue),
      r.packagesBought, r.newPackages, r.renewals, money(r.packageRevenue),
      money(r.totalRevenue ?? r.dropInRevenue + r.packageValue + r.packageRevenue), r.uniqueMembers,
    ]),
  ];

  const coachPackages: XlsxCell[][] = [
    ["Coach", "Package", "Bookings in this class"],
    ...data.coaches.flatMap((r) =>
      [...r.packages].sort((a, b) => b.uses - a.uses).map((p) => [r.name, p.name, p.uses]),
    ),
  ];

  const sessions: XlsxCell[][] = [
    [
      "Date & time", "Day", "Branch", "Coaches", "Hours", "Capacity", "Booked", "Attended", "Show-up %", "Fill %",
      "Paid package bookings", "Paid package bookings attended", "Package value used (EGP)",
      "Drop-ins", "Drop-ins attended", "Drop-in revenue (EGP)",
    ],
    ...[...data.sessions]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => [
        formatDateTime(r.date),
        new Date(r.date).toLocaleDateString("en-GB", { weekday: "long", timeZone: "Africa/Cairo" }),
        r.branch,
        r.coaches.join(", ") || "No coach assigned",
        r.hours, r.capacity, r.booked, r.attended,
        r.booked ? pct((r.attended / r.booked) * 100) : "",
        r.capacity ? pct((r.booked / r.capacity) * 100) : "",
        r.packageUses, r.attendedPackageUses, money(r.packageValue),
        r.dropIns, r.attendedDropIns, money(r.dropInRevenue),
      ]),
  ];

  const days: XlsxCell[][] = [
    [
      "Date", "Day", "Sessions", "Hours", "Coaches", "Booked", "Attended", "Show-up %",
      "Paid package bookings", "Paid package bookings attended", "Package value used (EGP)",
      "Drop-ins", "Drop-ins attended", "Drop-in revenue (EGP)",
      "Packages bought", "New", "Renewals", "Package sales (EGP)", "Not linked purchases", "Total brought in (EGP)",
    ],
    ...[...(data.days ?? [])]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => [
        r.date, weekday(r.date), r.sessions, r.hours, r.coaches.join(", "), r.booked, r.attended, pct(r.attendanceRate),
        r.packageUses, r.attendedPackageUses, money(r.packageValue),
        r.dropIns, r.attendedDropIns, money(r.dropInRevenue),
        r.packagesBought, r.newPackages, r.renewals, money(r.packageRevenue), r.otherPurchases, money(r.totalRevenue),
      ]),
  ];

  const trend: XlsxCell[][] = [
    [
      "Month", "Sessions", "Booked", "Attended",
      "Drop-in revenue (EGP)", "Package value used (EGP)", "Package sales (EGP)", "Total (EGP)",
    ],
    ...(data.trend ?? []).map((r) => [
      r.bucket, r.sessions, r.booked, r.attended, money(r.dropInRevenue), money(r.packageValue), money(r.packageRevenue),
      money(r.dropInRevenue + r.packageValue + r.packageRevenue),
    ]),
  ];

  const purchaseHeader = [
    "Date", "Member", "Phone", "Package", "Type", "Amount (EGP)", "Payment method", "Refunded",
    "Linked", "Credited to", "Coaches on it", "Share per coach (EGP)", "Session credited",
  ];
  const purchaseRow = (r: ClassDetailData["purchases"][number]): XlsxCell[] => [
    formatDateTime(r.date), r.memberName, r.phone, r.packageName,
    r.coaches.length ? (r.type === "RENEWAL" ? "Renewal" : "New") : "Not linked",
    money(r.amount), r.paymentMethod, r.refunded ? "Yes" : "No",
    r.coaches.length ? "Yes" : "No", r.coaches.join(", ") || "Not linked", r.coaches.length,
    r.coaches.length ? money(r.amount / r.coaches.length) : "",
    r.creditedSessionDate ? formatDateTime(r.creditedSessionDate) : "",
  ];
  const sortedPurchases = [...data.purchases].sort((a, b) => a.date.localeCompare(b.date));
  const linked = sortedPurchases.filter((p) => p.coaches.length);
  const unlinked = sortedPurchases.filter((p) => !p.coaches.length);

  // One row per coach credited: makes "sales per coach" a simple pivot / filter.
  const purchasesByCoach: XlsxCell[][] = [
    ["Coach", "Date", "Member", "Phone", "Package", "Type", "Full amount (EGP)", "Coach's share (EGP)", "Refunded", "Session credited"],
    ...linked.flatMap((r) =>
      r.coaches.map((c) => [
        c, formatDateTime(r.date), r.memberName, r.phone, r.packageName, r.type === "RENEWAL" ? "Renewal" : "New",
        money(r.amount), money(r.amount / r.coaches.length), r.refunded ? "Yes" : "No",
        r.creditedSessionDate ? formatDateTime(r.creditedSessionDate) : "",
      ]),
    ),
  ];

  // Package mix: how many of each package was bought, new vs renewal vs not linked.
  const byPackage = new Map<string, { n: number; newN: number; ren: number; un: number; refunded: number; amount: number }>();
  for (const p of data.purchases) {
    const e = byPackage.get(p.packageName) ?? { n: 0, newN: 0, ren: 0, un: 0, refunded: 0, amount: 0 };
    e.n++;
    e.amount += p.amount;
    if (p.refunded) e.refunded++;
    if (!p.coaches.length) e.un++;
    else if (p.type === "RENEWAL") e.ren++;
    else e.newN++;
    byPackage.set(p.packageName, e);
  }
  const packageMix: XlsxCell[][] = [
    ["Package", "Bought", "New", "Renewals", "Not linked", "Refunded", "Total amount (EGP)"],
    ...[...byPackage.entries()]
      .sort((a, b) => b[1].amount - a[1].amount)
      .map(([name, e]) => [name, e.n, e.newN, e.ren, e.un, e.refunded, money(e.amount)]),
  ];

  // ---- Who came: one row per booking, from each day's detail ----
  const bookings = (extra.days ?? [])
    .flatMap((d) =>
      d.sessions.flatMap((ss) =>
        ss.attendees.map((a) => ({ ...a, start: String(ss.start), branch: ss.branch, coaches: ss.coaches, day: d.date })),
      ),
    )
    .sort((a, b) => a.start.localeCompare(b.start) || Number(b.attended) - Number(a.attended) || a.name.localeCompare(b.name));
  type Booking = (typeof bookings)[number];
  const bookingHeader = [
    "Date & time", "Day", "Branch", "Coaches", "Name", "Phone", "Booked with", "Package", "Attended",
    "Drop-in paid (EGP)", "Package session value (EGP)",
  ];
  const bookingRow = (b: Booking): XlsxCell[] => [
    formatDateTime(b.start), weekday(b.day), b.branch, b.coaches.join(", "), b.name, b.phone, KIND[b.kind] ?? b.kind,
    b.kind === "PACKAGE" ? b.packageName : "", b.attended ? "Yes" : "No",
    b.kind === "PACKAGE" ? "" : money(b.paidAmount ?? 0), b.kind === "PACKAGE" ? money(b.sessionValue) : "",
  ];
  const attendedRows = bookings.filter((b) => b.attended);
  const dropIns = bookings.filter((b) => b.kind !== "PACKAGE");
  const paidDropIns = dropIns.filter((b) => (b.paidAmount ?? 0) > 0);
  const dropInPaid = stats(paidDropIns.map((b) => b.paidAmount ?? 0));

  // New package buyers. The page's "New" count is the ones credited to a coach of this class.
  const newLinked = sortedPurchases.filter((p) => p.type === "NEW" && p.coaches.length);
  const newUnlinked = sortedPurchases.filter((p) => p.type === "NEW" && !p.coaches.length);
  const newBuyers = new Set(newLinked.map((p) => personKey(p.memberName, p.phone)));

  // ---- One row per person ----
  type Person = {
    name: string; phone: string; booked: number; attended: number; pkg: number; drop: number; paid: number;
    packages: Set<string>; first: string; last: string; newPkgs: string[]; renewals: number;
  };
  const people = new Map<string, Person>();
  const person = (name: string, phone: string) => {
    const k = personKey(name, phone);
    let p = people.get(k);
    if (!p) {
      p = { name, phone, booked: 0, attended: 0, pkg: 0, drop: 0, paid: 0, packages: new Set(), first: "", last: "", newPkgs: [], renewals: 0 };
      people.set(k, p);
    }
    return p;
  };
  for (const b of bookings) {
    const p = person(b.name, b.phone);
    p.booked++;
    if (b.attended) {
      p.attended++;
      if (!p.first || b.start < p.first) p.first = b.start;
      if (b.start > p.last) p.last = b.start;
    }
    if (b.kind === "PACKAGE") {
      p.pkg++;
      p.packages.add(b.packageName);
    } else {
      p.drop++;
      p.paid += b.paidAmount ?? 0;
    }
  }
  for (const pu of linked) {
    const p = person(pu.memberName, pu.phone);
    if (pu.type === "NEW") p.newPkgs.push(pu.packageName);
    else p.renewals++;
  }
  const peopleRows: XlsxCell[][] = [
    [
      "Name", "Phone", "Booked", "Attended", "Show-up %", "With a package", "Drop-ins", "Drop-ins paid (EGP)",
      "Packages used", "First class attended", "Last class attended", "Got a new package", "New packages bought", "Renewals",
    ],
    ...[...people.values()]
      .sort((a, b) => b.attended - a.attended || a.name.localeCompare(b.name))
      .map((p) => [
        p.name, p.phone, p.booked, p.attended, p.booked ? pct((p.attended / p.booked) * 100) : "", p.pkg, p.drop, money(p.paid),
        [...p.packages].join(", "), p.first ? formatDateTime(p.first) : "", p.last ? formatDateTime(p.last) : "",
        p.newPkgs.length ? "Yes" : "No", p.newPkgs.join(", "), p.renewals,
      ]),
  ];

  const newPackageRows: XlsxCell[][] = [
    ["Date", "Member", "Phone", "Package", "Price paid (EGP)", "Payment method", "Refunded", "Credited to", "Session credited"],
    ...[...newLinked, ...newUnlinked].map((r) => [
      formatDateTime(r.date), r.memberName, r.phone, r.packageName, money(r.amount), r.paymentMethod, r.refunded ? "Yes" : "No",
      r.coaches.join(", ") || "Not linked", r.creditedSessionDate ? formatDateTime(r.creditedSessionDate) : "",
    ]),
  ];

  // ---- What each package costs ----
  const priceRows = packagePriceRows(
    bookings.filter((b) => b.kind === "PACKAGE").map((b) => ({ name: b.packageName, attended: b.attended, sessionValue: b.sessionValue })),
    data.purchases.map((p) => ({ name: p.packageName, amount: p.amount })),
    data.coaches.flatMap((c) => c.packages.map((p) => p.name)),
    extra.packages ?? [],
  );

  const dropInRows: XlsxCell[][] = [
    ["Date & time", "Day", "Branch", "Coaches", "Name", "Phone", "Member or not", "Attended", "Paid (EGP)"],
    ...dropIns.map((b) => [
      formatDateTime(b.start), weekday(b.day), b.branch, b.coaches.join(", "), b.name, b.phone,
      b.kind === "NON_MEMBER" ? "Non-member" : "Member", b.attended ? "Yes" : "No", money(b.paidAmount ?? 0),
    ]),
  ];
  const dropInPrices = new Map<number, number>();
  for (const b of paidDropIns) dropInPrices.set(b.paidAmount ?? 0, (dropInPrices.get(b.paidAmount ?? 0) ?? 0) + 1);

  // ---- Extra summary sections, placed before "Total" ----
  const extraSummary: XlsxCell[][] = [];
  if (extra.days) {
    extraSummary.push(
      ["People"],
      ["People who booked", people.size ? new Set(bookings.map((b) => personKey(b.name, b.phone))).size : 0],
      ["People who attended", new Set(attendedRows.map((b) => personKey(b.name, b.phone))).size],
      ["Visits attended (all)", attendedRows.length],
      ["  with a package", attendedRows.filter((b) => b.kind === "PACKAGE").length],
      ["  as a member drop-in", attendedRows.filter((b) => b.kind === "DROP_IN").length],
      ["  as a non-member drop-in", attendedRows.filter((b) => b.kind === "NON_MEMBER").length],
      [],
      ["Drop-in prices"],
      ["Drop-ins booked", dropIns.length],
      ["Drop-ins that paid", paidDropIns.length],
      ["Drop-in money (EGP)", money(paidDropIns.reduce((t, b) => t + (b.paidAmount ?? 0), 0))],
      ["Lowest drop-in paid (EGP)", money(dropInPaid?.min)],
      ["Highest drop-in paid (EGP)", money(dropInPaid?.max)],
      ["Average drop-in paid (EGP)", money(dropInPaid?.avg)],
      ...[...dropInPrices.entries()].sort((a, b) => b[1] - a[1]).map(([price, n]): XlsxCell[] => [`  drop-ins at EGP ${price}`, n]),
      [],
    );
  }
  extraSummary.push(
    ["New packages"],
    ["People who got a new package", newBuyers.size],
    ["New packages bought (credited to a coach)", newLinked.length],
    ["New package sales (EGP)", money(newLinked.reduce((t, p) => t + p.amount, 0))],
    ["New packages bought (not linked)", newUnlinked.length],
    [],
  );
  if (extra.missingDays?.length) extraSummary.push(["Days that could not be loaded", extra.missingDays.join(", ")], []);
  const totalAt = summary.findIndex((r) => r[0] === "Total");
  summary.splice(totalAt < 0 ? summary.length : totalAt, 0, ...extraSummary);

  const sheets: XlsxSheet[] = [
    { name: "Summary", rows: summary, header: false },
    { name: "Coaches", rows: coaches },
    { name: "Coach packages used", rows: coachPackages },
    { name: "Sessions", rows: sessions },
  ];
  if (data.days) sheets.push({ name: "Day by day", rows: days });
  // Daily trend points repeat "Day by day"; only monthly totals add something new.
  if (data.trend?.length && data.granularity === "month") sheets.push({ name: "By month", rows: trend });
  if (extra.days) {
    sheets.push(
      { name: "People", rows: peopleRows },
      { name: "Attendance (who came)", rows: [bookingHeader, ...attendedRows.map(bookingRow)] },
      { name: "All bookings", rows: [bookingHeader, ...bookings.map(bookingRow)] },
      { name: "Drop-ins", rows: dropInRows },
      { name: "Payments (who paid)", rows: [PAYMENT_HEADER, ...classPaymentRows(extra.days).map(paymentCells)] },
    );
  }
  sheets.push({ name: "New packages", rows: newPackageRows });
  if (extra.packages) sheets.push({ name: "Package prices", rows: priceRows });
  sheets.push(
    { name: "Packages bought (all)", rows: [purchaseHeader, ...sortedPurchases.map(purchaseRow)] },
    { name: "Packages bought - linked", rows: [purchaseHeader, ...linked.map(purchaseRow)] },
    { name: "Packages bought - not linked", rows: [purchaseHeader, ...unlinked.map(purchaseRow)] },
    { name: "Packages bought by coach", rows: purchasesByCoach },
    { name: "Package mix", rows: packageMix },
  );
  return sheets;
}

/**
 * One row per priced package (per branch) that was booked or bought here, with what members
 * actually paid; packages no longer in the price list are listed at the end.
 */
export function packagePriceRows(
  uses: { name: string; attended: boolean; sessionValue: number | null }[],
  bought: { name: string; amount: number }[],
  otherNames: string[],
  packages: ClassExportPackage[],
): XlsxCell[][] {
  const norm = (n: string) => n.trim().toLowerCase();
  const usedHere = new Map<string, { name: string; bookings: number; attended: number; value: number | null }>();
  for (const u of uses) {
    const e = usedHere.get(norm(u.name)) ?? { name: u.name, bookings: 0, attended: 0, value: u.sessionValue };
    e.bookings++;
    if (u.attended) e.attended++;
    usedHere.set(norm(u.name), e);
  }
  for (const n of otherNames) if (!usedHere.has(norm(n))) usedHere.set(norm(n), { name: n, bookings: 0, attended: 0, value: null });
  const paidBy = new Map<string, { name: string; amounts: number[] }>();
  for (const b of bought) {
    const e = paidBy.get(norm(b.name)) ?? { name: b.name, amounts: [] };
    e.amounts.push(b.amount);
    paidBy.set(norm(b.name), e);
  }
  const relevant = new Set([...usedHere.keys(), ...paidBy.keys()]);
  const listed = packages.filter((p) => relevant.has(norm(p.name)));
  const listedNames = new Set(listed.map((p) => norm(p.name)));
  const tail = (key: string): XlsxCell[] => {
    const paid = stats(paidBy.get(key)?.amounts ?? []);
    const used = usedHere.get(key);
    return [paidBy.get(key)?.amounts.length ?? 0, money(paid?.min), money(paid?.max), money(paid?.avg), used?.bookings ?? 0, used?.attended ?? 0];
  };
  return [
    [
      "Package", "Branch", "Category", "Sessions", "Expiry", "List price (EGP)", "Price per session (EGP)", "Hidden",
      "Bought in period", "Lowest paid (EGP)", "Highest paid (EGP)", "Average paid (EGP)", "Bookings here", "Attended here",
    ],
    ...[...listed]
      .sort((a, b) => a.name.localeCompare(b.name) || a.branch.localeCompare(b.branch))
      .map((p) => [
        p.name, p.branch, p.category, p.sessions, p.expiry, money(p.price),
        p.price != null && p.sessions ? money(p.price / p.sessions) : "", p.hidden ? "Yes" : "No",
        ...tail(norm(p.name)),
      ]),
    // Packages seen here that aren't in the price list (renamed or deleted since).
    ...[...relevant]
      .filter((k) => !listedNames.has(k))
      .map((k) => {
        const used = usedHere.get(k);
        return [
          paidBy.get(k)?.name ?? used?.name ?? k, "Not in package list", "", "", "", "",
          used?.value != null ? money(used.value) : "", "", ...tail(k),
        ];
      }),
  ];
}
