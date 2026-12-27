import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clientPage } from "@/components/client-page";
import { refreshPageData } from "@/lib/page-refresh";

let pathname = "/dashboard/our-members/m1";
let query = "";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(query),
}));

const deferred = () => {
  let resolve!: (text: string) => void;
  const promise = new Promise<string>((r) => (resolve = r));
  return { promise, resolve };
};

describe("clientPage", () => {
  beforeEach(() => {
    pathname = "/dashboard/our-members/m1";
    query = "";
  });

  it("shows the loading state, then the loaded page for the id in the address", async () => {
    const load = vi.fn(async ({ id }: { id: string }) => <p>member {id}</p>);
    const Page = clientPage(load, <p>loading</p>);
    render(<Page />);
    expect(screen.getByText("loading")).toBeTruthy();
    expect(await screen.findByText("member m1")).toBeTruthy();
  });

  it("reloads once for a burst of refreshes and keeps the old data visible meanwhile", async () => {
    let version = 0;
    const load = vi.fn(async () => <p>v{++version}</p>);
    const Page = clientPage(load, <p>loading</p>);
    render(<Page />);
    await screen.findByText("v1");
    await act(async () => {
      const refreshes = [refreshPageData(), refreshPageData()];
      expect(screen.getByText("v1")).toBeTruthy();
      await Promise.all(refreshes);
    });
    expect(screen.getByText("v2")).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("ignores a slow answer for a filter the user has already left", async () => {
    const answers: Record<string, ReturnType<typeof deferred>> = { a: deferred(), b: deferred() };
    const Page = clientPage(
      async ({ searchParams }) => <p>{await answers[searchParams.date].promise}</p>,
      <p>loading</p>,
    );
    query = "date=a";
    const view = render(<Page />);
    query = "date=b";
    view.rerender(<Page />);
    await act(async () => answers.b.resolve("day b"));
    await act(async () => answers.a.resolve("day a"));
    await waitFor(() => expect(screen.getByText("day b")).toBeTruthy());
    expect(screen.queryByText("day a")).toBeNull();
  });
});
