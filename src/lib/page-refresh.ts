/**
 * Reloads the data of the page on screen. Pages load their data in the browser
 * (see `clientPage`), so Next's own router.refresh()/revalidatePath() cannot.
 */
type Listener = () => Promise<void>;

const listeners = new Set<Listener>();
let scheduled: Promise<void> | null = null;

export function onPageRefresh(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Calls made close together share one reload. Resolves when it has finished. */
export function refreshPageData(): Promise<void> {
  scheduled ??= new Promise<void>((resolve) => setTimeout(resolve, 50)).then(async () => {
    scheduled = null;
    await Promise.all([...listeners].map((listener) => listener()));
  });
  return scheduled;
}

/** Same call shape as next/cache: any path reloads the page on screen, as it did there. */
export function revalidatePath(_path: string): void {
  void refreshPageData();
}
