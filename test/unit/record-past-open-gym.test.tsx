import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { parseMembers } from "@/lib/utils/parsers/members-parser";
import type { MemberPackage } from "@/components/ui/members/columns";

const recordPreviousSessionsAction = vi.fn();
const getPackages = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/lib/actions/member-actions", () => ({
  recordPreviousSessionsAction: (...args: unknown[]) =>
    recordPreviousSessionsAction(...args),
}));
vi.mock("@/lib/actions/freeze-actions", () => ({
  adminUnfreezePackageAction: vi.fn(),
}));
vi.mock("@/lib/data/package", () => ({ getPackages: () => getPackages() }));
// Not under test, and they pull in server actions.
vi.mock("@/components/ui/dialogs/member package/add-classes", () => ({ default: () => null }));
vi.mock("@/components/ui/dialogs/member package/extend-package", () => ({ default: () => null }));
vi.mock("@/components/ui/dialogs/member package/sub-package", () => ({ default: () => null }));
vi.mock("@/components/ui/dialogs/member package/cancel-package", () => ({ default: () => null }));
vi.mock("@/components/ui/dialogs/freeze/freeze-package-dialog", () => ({
  FreezePackageDialog: () => null,
}));

import Packages from "@/components/ui/cards/packages";
import { MobilePackageCard } from "@/components/ui/cards/mobile-package-card";
import RecordPastSessionsDialog from "@/components/ui/dialogs/member package/record-past-sessions-dialog";

const yoga = { _id: "yoga", title: "Flow Yoga" };

/** A member package as the API sends it, run through the real parser. */
function held(
  category: string,
  name: string,
  over: Record<string, unknown> = {},
): MemberPackage {
  const [member] = parseMembers([
    {
      uid: { _id: "u1", name: "Sample Member", phoneNumber: "0100" },
      packages: [
        {
          pkgId: { _id: "p1", name, category, opensClasses: ["yoga"] },
          pkgStartDate: new Date(Date.now() - 20 * 864e5).toISOString(),
          pkgEndDate: new Date(Date.now() + 20 * 864e5).toISOString(),
          status: "Active",
          remainingClasses: 0,
          ...over,
        },
      ],
    },
  ]);
  return member.packages[0];
}

const mix = (over = {}) => held("MIXED", "Spacer Mix (Studio + Space)", over);
const classOnly = (over = {}) => held("STUDIO", "Studio 10", over);
const past = new Date(Date.now() - 30 * 864e5).toISOString();

beforeEach(() => {
  recordPreviousSessionsAction.mockResolvedValue({ success: true });
  getPackages.mockResolvedValue([
    { _id: "p1", name: "Spacer Mix (Studio + Space)", category: "MIXED", opensClasses: [yoga] },
  ]);
});

describe.each([
  ["desktop table", (pkg: MemberPackage) => (
    <Packages memberPackages={[pkg]} uid="u1" packages={[]} hideHeader />
  )],
  ["mobile card", (pkg: MemberPackage) => <MobilePackageCard pkg={pkg} uid="u1" />],
])("Record past sessions in the %s menu", (_layout, ui) => {
  it.each([
    ["mix package with no classes left", () => mix(), true],
    ["open gym package bundling classes, none left", () => held("OPEN_GYM", "Monthly plus ten"), true],
    ["mix package with classes left", () => mix({ remainingClasses: 4 }), true],
    ["class-only package with classes left", () => classOnly({ remainingClasses: 4 }), true],
    ["class-only package with no classes left", () => classOnly(), false],
    ["expired mix package with no classes left", () => mix({ pkgEndDate: past }), false],
    ["frozen mix package", () => mix({ status: "FROZEN" }), false],
  ])("%s", async (_label, pkg, enabled) => {
    const user = userEvent.setup();
    render(ui(pkg()));
    // The table renders both layouts (CSS hides one); the last is the table's.
    await user.click(screen.getAllByRole("button", { name: "Open menu" }).at(-1)!);
    const item = await screen.findByRole("menuitem", { name: "Record past sessions" });
    if (enabled) expect(item).not.toHaveAttribute("aria-disabled");
    else expect(item).toHaveAttribute("aria-disabled", "true");
  });
});

describe("Record past sessions pop-up at zero classes left", () => {
  const open = async (pkg: MemberPackage) => {
    render(<RecordPastSessionsDialog uid="u1" packages={[pkg]} defaultPkg={pkg} open />);
    await waitFor(() => expect(getPackages).toHaveBeenCalled());
    return userEvent.setup();
  };

  it("records an open gym visit on a mix package without using a class", async () => {
    const user = await open(mix());
    await user.click(await screen.findByRole("button", { name: "Add Session" }));

    expect(screen.getByText("Classes to deduct:").nextSibling).toHaveTextContent("0");
    expect(screen.queryByText(/Package will complete/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Record 1 Session" }));
    await waitFor(() => expect(recordPreviousSessionsAction).toHaveBeenCalled());
    const form = recordPreviousSessionsAction.mock.calls[0][1] as FormData;
    expect(JSON.parse(form.get("previousSessionDates") as string)).toEqual([
      expect.objectContaining({ classId: "OPEN_GYM", isOpenGym: true }),
    ]);
  });

  it("does not let a class be added on that package", async () => {
    const user = await open(mix());
    await user.click(await screen.findByRole("combobox"));
    await user.click(await screen.findByText("Flow Yoga"));
    expect(screen.getByRole("button", { name: "Add Session" })).toBeDisabled();
  });

  it("stays blocked on a class-only package", async () => {
    getPackages.mockResolvedValue([
      { _id: "p1", name: "Studio 10", category: "STUDIO", opensClasses: [yoga] },
    ]);
    await open(classOnly());
    expect(await screen.findByRole("button", { name: "Add Session" })).toBeDisabled();
  });
});
