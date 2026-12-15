import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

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

import { toast } from "react-hot-toast";
import { MemberNotes } from "@/components/ui/members/member-notes";
import { canKeepMemberNotes } from "@/lib/config/roles";

const at = "2026-12-01T10:00:00.000Z";
const note = { id: "n1", text: "Call about renewal", createdAt: at, updatedAt: at };

beforeEach(() => {
  vi.clearAllMocks();
  actions.getMemberNotesAction.mockResolvedValue({ success: true, data: [note] });
});

describe("MemberNotes", () => {
  it("shows existing notes and says they are private", async () => {
    render(<MemberNotes uid="u1" />);
    expect(await screen.findByText("Call about renewal")).toBeInTheDocument();
    expect(screen.getByText("Only you can see these")).toBeInTheDocument();
  });

  it("adds a note, and will not save an empty one", async () => {
    actions.addMemberNoteAction.mockResolvedValue({
      success: true,
      data: { ...note, id: "n2", text: "Bring medical form" },
    });
    render(<MemberNotes uid="u1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Add note" }));
    const save = screen.getByRole("button", { name: "Save note" });
    await userEvent.type(screen.getByLabelText("Note"), "   ");
    expect(save).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Note"), "Bring medical form");
    await userEvent.click(save);
    expect(actions.addMemberNoteAction).toHaveBeenCalledWith("u1", "Bring medical form");
    expect(await screen.findByText("Bring medical form")).toBeInTheDocument();
  });

  it("keeps the typed text when saving fails", async () => {
    actions.addMemberNoteAction.mockResolvedValue({ success: false, message: "Offline" });
    render(<MemberNotes uid="u1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Add note" }));
    await userEvent.type(screen.getByLabelText("Note"), "Do not lose me");
    await userEvent.click(screen.getByRole("button", { name: "Save note" }));
    expect(toast.error).toHaveBeenCalledWith("Offline");
    expect(screen.getByLabelText("Note")).toHaveValue("Do not lose me");
  });

  it("asks before deleting", async () => {
    actions.deleteMemberNoteAction.mockResolvedValue({ success: true, data: undefined });
    render(<MemberNotes uid="u1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Delete note" }));
    expect(actions.deleteMemberNoteAction).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(actions.deleteMemberNoteAction).toHaveBeenCalledWith("u1", "n1");
    expect(screen.queryByText("Call about renewal")).not.toBeInTheDocument();
  });
});

it("is offered to management and branch admins only", () => {
  expect(["management", "admin", "branch_admin"].every(canKeepMemberNotes)).toBe(true);
  expect(
    ["accountant", "mailer", "sales_manager", "coach", "member", "user", undefined].some(
      canKeepMemberNotes
    )
  ).toBe(false);
});
