import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const getMembers = vi.hoisted(() => vi.fn());
vi.mock("@/lib/data/member", () => ({ getMembers }));
vi.mock("next/navigation", () => {
  const router = { replace: vi.fn(), push: vi.fn(), prefetch: vi.fn() };
  const params = new URLSearchParams();
  return {
    useRouter: () => router,
    usePathname: () => "/dashboard/our-members",
    useSearchParams: () => params,
  };
});
vi.mock("@/components/ui/dialogs/lazy", () => ({ RegisterMember: () => null }));
vi.mock("@/components/ui/members/data-table", () => ({
  DataTable: ({ data }: { data: { name: string }[] }) => <ul>{data.map((m) => <li key={m.name}>{m.name}</li>)}</ul>,
}));

import MembersContainer from "@/components/ui/members/members-container";
import { refreshPageData } from "@/lib/page-refresh";

const page = (name: string) => ({ data: [{ id: "1", name, phone: "", packages: [] }], total: 1 });

beforeEach(() => getMembers.mockReset());

it("shows a saved member's new details without a manual refresh", async () => {
  getMembers.mockResolvedValueOnce(page("Old Name")).mockResolvedValue(page("New Name"));
  const { unmount } = render(<MembersContainer />);
  await screen.findAllByText("Old Name");

  await act(() => refreshPageData());
  await waitFor(() => expect(screen.getAllByText("New Name").length).toBeGreaterThan(0));

  unmount();
  const calls = getMembers.mock.calls.length;
  await refreshPageData();
  expect(getMembers).toHaveBeenCalledTimes(calls);
});
