import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const { logoutCoachAction, clearClientToken, replace } = vi.hoisted(() => ({
  logoutCoachAction: vi.fn(async () => ({ success: true })),
  clearClientToken: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("@/lib/actions/coach-auth-actions", () => ({ logoutCoachAction }));
vi.mock("@/lib/client-token", () => ({ clearClientToken }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/hooks", () => ({
  useAppDispatch: () => vi.fn(),
  useAppSelector: (pick: (s: unknown) => unknown) => pick({ coach: {} }),
}));
vi.mock("@/hooks/useCoachApi", () => ({ useCoachApi: () => ({}) }));

import { CoachSettings } from "@/components/coach/CoachSettings";

it("signs the coach out before going to the login page", async () => {
  render(<CoachSettings />);
  fireEvent.click(screen.getByRole("button", { name: "Logout" }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  expect(logoutCoachAction).toHaveBeenCalledOnce();
  expect(clearClientToken).toHaveBeenCalledOnce();
  expect(logoutCoachAction.mock.invocationCallOrder[0]).toBeLessThan(replace.mock.invocationCallOrder[0]);
});
