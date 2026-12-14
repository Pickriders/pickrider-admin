/**
 * Runs `fn` at most once per `minGapMs`, `firstDelayMs` after the first call of a quiet spell.
 * Every call inside a window folds into the one run at the end of it, so a steady stream of
 * events costs one run per window instead of one per event (and is never starved, unlike a
 * debounce that restarts on each event).
 */
export function throttleTrailing(fn: () => void, minGapMs: number, firstDelayMs = 0) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastRun = -Infinity;
  const call = () => {
    if (timer !== undefined) return;
    const wait = Math.max(firstDelayMs, lastRun + minGapMs - Date.now());
    timer = setTimeout(() => {
      timer = undefined;
      lastRun = Date.now();
      fn();
    }, wait);
  };
  call.cancel = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  return call;
}
