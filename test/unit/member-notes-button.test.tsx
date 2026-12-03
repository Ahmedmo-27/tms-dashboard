import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const auth = vi.hoisted(() => ({ role: "management" }));
vi.mock("@/lib/hooks", () => ({ useAppSelector: () => ({ role: auth.role }) }));

const actions = vi.hoisted(() => ({
  getMemberNotesAction: vi.fn(),
  addMemberNoteAction: vi.fn(),
  updateMemberNoteAction: vi.fn(),
  deleteMemberNoteAction: vi.fn(),
}));
vi.mock("@/lib/actions/member-note-actions", () => actions);
vi.mock("react-hot-toast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { MemberNotesButton } from "@/components/ui/members/member-notes-button";

const at = "2026-12-01T10:00:00.000Z";
const note = { id: "n1", text: "Call about renewal", createdAt: at, updatedAt: at };

beforeEach(() => {
  vi.clearAllMocks();
  auth.role = "management";
  actions.getMemberNotesAction.mockResolvedValue({ success: true, data: [note] });
});

describe("MemberNotesButton", () => {
  it("loads notes only once opened, and adds one without opening the row", async () => {
    const openRow = vi.fn();
    actions.addMemberNoteAction.mockResolvedValue({
      success: true,
      data: { ...note, id: "n2", text: "Bring form" },
    });
    render(
      <div onClick={openRow}>
        <MemberNotesButton uid="u1" memberName="Sample Member" />
      </div>
    );
    expect(actions.getMemberNotesAction).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Notes for Sample Member" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(await dialog.findByText("Call about renewal")).toBeInTheDocument();
    expect(actions.getMemberNotesAction).toHaveBeenCalledWith("u1");

    await userEvent.click(dialog.getByRole("button", { name: "Add note" }));
    await userEvent.type(dialog.getByLabelText("Note"), "Bring form");
    await userEvent.click(dialog.getByRole("button", { name: "Save note" }));
    expect(await dialog.findByText("Bring form")).toBeInTheDocument();
    expect(actions.addMemberNoteAction).toHaveBeenCalledWith("u1", "Bring form");

    await userEvent.click(dialog.getByRole("button", { name: "Close" }));
    expect(openRow).not.toHaveBeenCalled();
  });

  it("is hidden from roles that cannot keep notes", () => {
    auth.role = "accountant";
    render(<MemberNotesButton uid="u1" memberName="Sample Member" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
