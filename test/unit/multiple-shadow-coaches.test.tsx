import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { parseSchedule } from "@/lib/utils/parsers/schedule-parser";
import { formatShadowCoaches, getShadowCoachOptions } from "@/lib/utils/shadow-coaches";
import { AssignShadowCoachDialog } from "@/components/coach/AssignShadowCoachDialog";
import { ShadowCoachChecklistModal } from "@/components/coach/ShadowCoachChecklistModal";

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));
vi.mock("@/hooks/useCoachApi", () => ({ useCoachApi: () => api }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const coach = (id: string, name: string, shadowCategory = "STUDIO") => ({
  coachId: id,
  coachName: name,
  shadowCategory,
  trackingMode: "attendance",
  attendedClassesCount: 0,
});

describe("multiple shadow coaches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.patch.mockResolvedValue({ data: { data: {} } });
  });

  it("keeps shadow coaches through the schedule parser, so editing a class does not clear them", () => {
    const shadowCoaches = [
      { id: "a", name: "Ann", currentPhase: 1 },
      { id: "b", name: "Ben", currentPhase: 2 },
    ];
    const [parsed] = parseSchedule(
      [{ _id: "c1", bookedMembers: [], scans: [], startTime: new Date(), endTime: new Date(), shadowCoaches }],
      []
    );
    expect(parsed.shadowCoaches).toEqual(shadowCoaches);
    expect(formatShadowCoaches(parsed.shadowCoaches)).toBe("Ann (1/3), Ben (2/3)");
  });

  it("offers coaches of the class category plus anyone already assigned", () => {
    const options = getShadowCoachOptions(
      [
        { _id: "a", coachName: "Ann", isShadowCoach: true, shadowCategory: "STUDIO" },
        { _id: "f", coachName: "Fay", isShadowCoach: true, shadowCategory: "FUNCTIONAL_TRAINING" },
        { _id: "l", coachName: "Lead" },
      ],
      "STUDIO",
      [{ id: "gone", name: "Promoted Pat" }]
    );
    expect([...options.values()]).toEqual(["a", "gone"]);
  });

  it("adds a coach without dropping the ones already assigned", async () => {
    api.get.mockResolvedValue({ data: { data: [coach("a", "Ann"), coach("b", "Ben")] } });
    render(
      <AssignShadowCoachDialog
        open
        onClose={vi.fn()}
        scheduledClassId="c1"
        classCategory="STUDIO"
        currentShadowCoaches={[{ id: "a", name: "Ann" }]}
      />
    );
    fireEvent.click(await screen.findByRole("checkbox", { name: /Ben/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save Assignment" }));
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith("/api/coach/managing/classes/c1/shadow-coach", {
        shadowCoachId: ["a", "b"],
      })
    );
  });

  it("switches coach in the checklist modal and marks attendance for the one shown", async () => {
    const shadowCoaches = [
      { id: "a", name: "Ann" },
      { id: "b", name: "Ben" },
    ];
    api.get.mockImplementation((_url: string, config: any) => {
      const shown = shadowCoaches.find((c) => c.id === (config.params.shadowCoachId ?? "a"));
      return Promise.resolve({
        data: {
          data: {
            shadowCoaches,
            shadowCoach: shown,
            progress: { trackingMode: "attendance", attendedClasses: [] },
          },
        },
      });
    });
    const onClose = vi.fn();
    render(<ShadowCoachChecklistModal open scheduledClassId="c1" onClose={onClose} />);

    fireEvent.click(await screen.findByRole("button", { name: "Ben" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Ben" }).getAttribute("aria-pressed")).toBe("true")
    );
    fireEvent.click(await screen.findByRole("button", { name: "Mark as Attended" }));
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        "/api/coach/classes/c1/shadow-attendance",
        expect.objectContaining({ attended: true, shadowCoachId: "b" })
      )
    );
  });
});
