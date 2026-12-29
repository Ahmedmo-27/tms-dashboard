"use client";

import { useEffect, useState, type ComponentType, type FocusEventHandler, type PointerEventHandler } from "react";
import toast from "react-hot-toast";

type OpenProps = { open?: boolean; onOpenChange?: (open: boolean) => void };

export type LazyTriggerProps = {
  onClick: () => void;
  onPointerEnter?: PointerEventHandler;
  onFocus?: FocusEventHandler;
  "aria-busy"?: boolean;
};

/**
 * Downloads a component once, on demand. Unlike next/dynamic, a failed download
 * is reported here and can be tried again; it does not take the page down. That
 * matters after a release: tabs opened before it ask for files that are gone.
 */
function lazyComponent<P>(load: () => Promise<ComponentType<P>>) {
  let loaded: ComponentType<P> | null = null;
  let loading: Promise<ComponentType<P>> | null = null;

  const get = () =>
    (loading ??= load().then(
      (component) => (loaded = component),
      (error) => {
        loading = null;
        throw error;
      }
    ));

  /** Null until `wanted` is true and the code has arrived. */
  function useLazy(wanted: boolean, onFail?: () => void): ComponentType<P> | null {
    const [Component, setComponent] = useState<ComponentType<P> | null>(() => loaded);
    useEffect(() => {
      if (!wanted || Component) return;
      let active = true;
      get().then(
        (component) => active && setComponent(() => component),
        (error) => {
          console.error("Could not load this part of the dashboard", error);
          if (!active) return;
          toast.error("This could not be opened. Refresh the page and try again.", { id: "lazy-load" });
          onFail?.();
        }
      );
      return () => {
        active = false;
      };
      // onFail is only a callback; a new one must not restart the download.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wanted, Component]);
    return Component;
  }

  return { useLazy, preload: () => void get().catch(() => {}) };
}

/**
 * A dialog opened from outside (`open` / `onOpenChange`), downloaded the first
 * time it opens. It then stays mounted, so its state and animations work as usual.
 */
export function lazyDialog<P extends object>(load: () => Promise<ComponentType<P>>) {
  const { useLazy } = lazyComponent(load);

  return function LazyDialog(props: P & OpenProps) {
    const [wanted, setWanted] = useState(Boolean(props.open));
    if (props.open && !wanted) setWanted(true);
    const Dialog = useLazy(Boolean(props.open), () => props.onOpenChange?.(false));
    return wanted && Dialog ? <Dialog {...props} /> : null;
  };
}

/**
 * A dialog that draws its own button. The button shows at once; the dialog
 * downloads when someone points at or clicks it, and then takes over with
 * `defaultOpen`. `Trigger` must look the same as the dialog's own button.
 * `openNow` opens it without a click, for links that lead straight to the dialog.
 */
export function lazyDialogWithTrigger<P extends { defaultOpen?: boolean }>(
  load: () => Promise<ComponentType<P>>,
  Trigger: ComponentType<P & LazyTriggerProps>
) {
  const { useLazy, preload } = lazyComponent(load);

  return function LazyDialogWithTrigger({ openNow, ...props }: Omit<P, "defaultOpen"> & { openNow?: boolean }) {
    const [clicked, setClicked] = useState(false);
    // Only when it turns on: a failed download must not start over by itself.
    useEffect(() => {
      if (openNow) setClicked(true);
    }, [openNow]);
    const Dialog = useLazy(clicked, () => setClicked(false));
    const own = props as unknown as P;
    if (clicked && Dialog) return <Dialog {...own} defaultOpen />;
    return (
      <Trigger
        {...own}
        onClick={() => setClicked(true)}
        onPointerEnter={preload}
        onFocus={preload}
        aria-busy={clicked}
      />
    );
  };
}
