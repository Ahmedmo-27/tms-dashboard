/**
 * setInterval for background refreshes nobody can see: it pauses while the tab
 * is hidden, and catches up at once when the tab is shown after a missed turn.
 * Returns the function that stops it.
 */
export function startVisibleInterval(run: () => void, ms: number): () => void {
  let last = Date.now();
  const tick = () => {
    if (document.hidden) return;
    last = Date.now();
    run();
  };
  const onVisible = () => {
    if (!document.hidden && Date.now() - last >= ms) tick();
  };
  const timer = setInterval(tick, ms);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
