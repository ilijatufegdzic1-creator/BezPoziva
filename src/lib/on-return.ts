/** Coming back sooner than this after the last refresh changes nothing. */
export const RETURN_REFRESH_MS = 30_000;

/** How often a page that stays in sight is read again. */
export const VISIBLE_REFRESH_MS = 60_000;

/**
 * Calls `refresh` when the page is looked at again (the phone unlocked, the
 * tab picked), at most once per RETURN_REFRESH_MS, and every
 * VISIBLE_REFRESH_MS while it stays in sight. The second one waits while
 * `busy` says that something is being typed or answered. Returns the way to
 * stop.
 */
export const onReturn = (
  page: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  >,
  refresh: () => void,
  now: () => number = Date.now,
  busy: () => boolean = () => false,
) => {
  let last = now();
  const refreshAfter = (wait: number) => {
    if (page.visibilityState !== "visible") return;
    if (now() - last < wait) return;
    last = now();
    refresh();
  };
  const onChange = () => refreshAfter(RETURN_REFRESH_MS);
  // Looked at more often than it refreshes: a tick that found the page busy
  // is made up for soon after.
  const timer = setInterval(() => {
    if (!busy()) refreshAfter(VISIBLE_REFRESH_MS);
  }, VISIBLE_REFRESH_MS / 4);
  page.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    page.removeEventListener("visibilitychange", onChange);
  };
};

/** An open window, or a field that is being filled in. */
export const isPageBusy = () =>
  document.querySelector('[role="dialog"], [role="alertdialog"]') !== null ||
  document.activeElement?.matches(
    "input, textarea, select, [contenteditable=true]",
  ) === true;
