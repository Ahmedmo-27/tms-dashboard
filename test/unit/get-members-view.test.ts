import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("@/lib/tms-api", () => ({ tms: { get: (...args: unknown[]) => get(...args) } }));

import { getMembers } from "@/lib/data/member";

const apiMember = {
  _id: "m1",
  uid: { _id: "u1", name: "Nour", phoneNumber: "01000000000", email: "n@x.test" },
  packages: [],
};

beforeEach(() => {
  get.mockResolvedValue({ data: { data: { members: [apiMember], total: 1 } } });
});

describe("getMembers view", () => {
  it("asks for the light list only when told to", async () => {
    await getMembers("Nour", 2, 25, undefined, undefined, "list");
    expect(get).toHaveBeenCalledWith("/admin/member", {
      params: { page: 2, limit: 25, view: "list", search: "Nour", name: "Nour", phone: "Nour" },
    });
  });

  it("keeps the full response for every other caller", async () => {
    await getMembers(null, 1, 1, "u1");
    await getMembers("x", 1, 10);
    for (const [, options] of get.mock.calls) {
      expect(options.params).not.toHaveProperty("view");
    }
  });

  it("parses a light response into table rows", async () => {
    const res = await getMembers(null, 1, 25, undefined, undefined, "list");
    expect(res.total).toBe(1);
    expect(res.data[0]).toMatchObject({ id: "u1", name: "Nour", phone: "01000000000", bookings: [], activePkgs: 0 });
  });
});
