import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const toastError = vi.fn();
vi.mock("react-hot-toast", () => ({ default: { error: (...args: unknown[]) => toastError(...args) } }));

import { lazyDialog, lazyDialogWithTrigger } from "@/components/lazy-dialog";

type Props = { name: string; open?: boolean; onOpenChange?: (open: boolean) => void };
const Real = ({ name, open }: Props) => <p>{open ? `open ${name}` : `closed ${name}`}</p>;

describe("lazyDialog", () => {
  it("downloads on first open and stays mounted after closing", async () => {
    const load = vi.fn(async () => Real);
    const Dialog = lazyDialog<Props>(load);
    const { rerender } = render(<Dialog name="x" open={false} />);
    expect(load).not.toHaveBeenCalled();
    rerender(<Dialog name="x" open />);
    await screen.findByText("open x");
    rerender(<Dialog name="x" open={false} />);
    screen.getByText("closed x");
  });

  it("closes with a message when the download fails, and can try again", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("gone")).mockResolvedValue(Real);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Dialog = lazyDialog<Props>(load);
    const onOpenChange = vi.fn();
    const { rerender } = render(<Dialog name="x" open onOpenChange={onOpenChange} />);
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toastError).toHaveBeenCalled();
    rerender(<Dialog name="x" open={false} onOpenChange={onOpenChange} />);
    rerender(<Dialog name="x" open onOpenChange={onOpenChange} />);
    await screen.findByText("open x");
  });
});

it("lazyDialogWithTrigger shows its button, then opens the real dialog", async () => {
  const load = vi.fn(async () => ({ defaultOpen }: { defaultOpen?: boolean }) => <p>{String(defaultOpen)}</p>);
  const Dialog = lazyDialogWithTrigger(load, ({ onClick }) => <button onClick={onClick}>Edit</button>);
  render(<Dialog />);
  expect(load).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Edit"));
  await screen.findByText("true");
});

it("openNow opens without a click, and a failed download does not repeat by itself", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  toastError.mockClear();
  const failing = vi.fn().mockRejectedValue(new Error("gone"));
  const Trigger = () => <button>Add</button>;
  const Broken = lazyDialogWithTrigger<{ defaultOpen?: boolean }>(failing, Trigger);
  const { unmount } = render(<Broken openNow />);
  await waitFor(() => expect(toastError).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(failing).toHaveBeenCalledTimes(1);
  screen.getByText("Add");
  unmount();

  const Working = lazyDialogWithTrigger<{ defaultOpen?: boolean }>(
    async () => function Dialog({ defaultOpen }) { return <p>{`opened ${defaultOpen}`}</p>; },
    Trigger
  );
  render(<Working openNow />);
  await screen.findByText("opened true");
});
