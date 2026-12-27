/**
 * Open gym invitations: the member page action, and how an invited guest shows
 * in the open gym check-in list.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const invite = vi.fn();
const undo = vi.fn();
const refresh = vi.fn();
vi.mock("@/lib/actions/open-gym-invitation-actions", () => ({
  inviteOpenGymGuestAction: (input: unknown) => invite(input),
  undoOpenGymInvitationAction: (input: unknown) => undo(input),
}));
vi.mock("@/lib/page-refresh", () => ({ refreshPageData: () => refresh() }));
vi.mock("react-hot-toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
  default: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/hooks/use-management-branch-selection", () => ({
  useManagementBranchSelection: () => ({
    locationId: "branch-1",
    setModalLocationId: vi.fn(),
    needsBranchSelection: false,
    hasLocationId: true,
  }),
}));
vi.mock("@/components/ui/dialogs/scans/edit-scan-row", () => ({
  EditScanRow: () => null,
}));
vi.mock("@/components/ui/dialogs/pt/pt-settle-dialog", () => ({
  PtSettleDialog: () => null,
}));

import { OpenGymInvitations } from "@/components/ui/members/open-gym-invitations";
import { AttendanceContainer } from "@/components/ui/scans/attendance-container";
import { parseMembers } from "@/lib/utils/parsers/members-parser";
import { parseDailyAttendance } from "@/lib/utils/parsers/scans-parser";

const DAY = 86400000;

const memberWith = (pkg: Record<string, unknown> = {}) =>
  parseMembers([
    {
      uid: { _id: "u1", name: "Nour Inviter", phoneNumber: "01000000000" },
      packages: [
        {
          _id: "sub-1",
          pkgId: { _id: "cat-1", name: "Space membership", category: "OPEN_GYM" },
          pkgStartDate: new Date(Date.now() - DAY).toISOString(),
          pkgEndDate: new Date(Date.now() + 20 * DAY).toISOString(),
          status: "ACTIVE",
          remainingClasses: 10000,
          invitationsTotal: 3,
          invitationsLeft: 2,
          openGymInvitations: [
            {
              guestName: "Laila Guest",
              guestPhone: "01099999999",
              usedAt: new Date().toISOString(),
              dayId: "day-1",
              rowId: "row-1",
            },
          ],
          ...pkg,
        },
      ],
    },
  ])[0];

const button = (name: RegExp) =>
  screen.getByRole("button", { name }) as HTMLButtonElement;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("member page", () => {
  it("shows the balance and uses one invitation for the typed guest", async () => {
    invite.mockResolvedValue({
      success: true,
      errors: null,
      data: { invitationsLeft: 1, invitationsTotal: 3 },
    });
    render(<OpenGymInvitations member={memberWith()} />);
    expect(screen.getByText("2 open gym invitations left")).toBeTruthy();

    fireEvent.click(button(/invite a guest/i));
    expect(button(/use invitation/i).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Guest name"), {
      target: { value: "Omar Friend" },
    });
    fireEvent.change(screen.getByLabelText("Guest phone number"), {
      target: { value: "0101 111 1111" },
    });
    // A double click must not send two requests.
    fireEvent.click(button(/use invitation/i));
    fireEvent.click(button(/checking in/i));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(invite).toHaveBeenCalledTimes(1);
    expect(invite).toHaveBeenCalledWith({
      uid: "u1",
      memberPackageId: "sub-1",
      name: "Omar Friend",
      phoneNumber: "01011111111",
      locationId: "branch-1",
    });
  });

  it("keeps the form open and explains a refusal", async () => {
    invite.mockResolvedValue({
      success: false,
      errors: { message: "This guest is already checked in to open gym today" },
      data: null,
    });
    render(<OpenGymInvitations member={memberWith()} />);
    fireEvent.click(button(/invite a guest/i));
    fireEvent.change(screen.getByLabelText("Guest name"), { target: { value: "Omar" } });
    fireEvent.change(screen.getByLabelText("Guest phone number"), {
      target: { value: "01011111111" },
    });
    fireEvent.click(button(/use invitation/i));
    expect((await screen.findByRole("alert")).textContent).toContain("already checked in");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("cannot invite with none left", () => {
    render(<OpenGymInvitations member={memberWith({ invitationsLeft: 0 })} />);
    expect(screen.getByText("No open gym invitations left")).toBeTruthy();
    expect(button(/invite a guest/i).disabled).toBe(true);
  });

  it("cannot invite from a frozen package", () => {
    render(<OpenGymInvitations member={memberWith({ status: "FROZEN" })} />);
    expect(button(/invite a guest/i).disabled).toBe(true);
  });

  it("stays out of the way for members without invitations", () => {
    const { container } = render(
      <OpenGymInvitations
        member={memberWith({
          invitationsTotal: 0,
          invitationsLeft: 0,
          openGymInvitations: undefined,
        })}
      />
    );
    expect(container.innerHTML).toBe("");
  });

  it("undoes a mistaken invitation after confirming", async () => {
    undo.mockResolvedValue({ success: true, errors: null, data: null });
    render(<OpenGymInvitations member={memberWith()} />);
    fireEvent.click(button(/1 used/i));
    fireEvent.click(button(/undo invitation for laila guest/i));
    expect(undo).not.toHaveBeenCalled();
    fireEvent.click(button(/^undo invitation$/i));
    await waitFor(() =>
      expect(undo).toHaveBeenCalledWith({ uid: "u1", dayId: "day-1", rowId: "row-1" })
    );
  });
});

describe("open gym check-ins", () => {
  it("marks the guest and links to the member who invited them", () => {
    const { openGym } = parseDailyAttendance([
      {
        _id: "day-1",
        openGymAttendance: [
          {
            _id: "row-1",
            guestName: "Laila Guest",
            guestPhone: "01099999999",
            time: new Date().toISOString(),
            method: "Invitation",
            status: "SUCCESS",
            invitedBy: { _id: "u1", name: "Nour Inviter" },
          },
        ],
      },
    ]);
    render(<AttendanceContainer title="Open Gym" classScans={openGym} />);
    expect(screen.getByText("Laila Guest")).toBeTruthy();
    expect(screen.getByText("01099999999")).toBeTruthy();
    expect(screen.getByText("Guest")).toBeTruthy();
    expect(screen.getByText("Invitation")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Nour Inviter" }).getAttribute("href")
    ).toBe("/dashboard/our-members/u1");
  });
});
