import { afterEach, describe, expect, it, vi } from "vitest";
import { scheduledClassSchema } from "@/lib/schemas/scheduledClassSchema";

const at = (ms: number) => ({
  clsId: "c",
  startTime: new Date(ms).toISOString(),
  endTime: new Date(ms + 3_600_000).toISOString(),
  coachId: ["k"],
  availableSlots: 5,
  locationId: "l",
});

describe("scheduledClassSchema start time", () => {
  afterEach(() => vi.restoreAllMocks());

  it("works in a browser that writes dates day-first", () => {
    vi.spyOn(Date.prototype, "toLocaleDateString").mockReturnValue("28/12/2026");
    expect(scheduledClassSchema.safeParse(at(Date.now() + 86_400_000)).success).toBe(true);
  });

  it("rejects a past day", () => {
    expect(scheduledClassSchema.safeParse(at(Date.now() - 2 * 86_400_000)).success).toBe(false);
  });
});
