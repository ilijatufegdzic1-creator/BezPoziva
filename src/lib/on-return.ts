/** Coming back sooner than this after the last refresh changes nothing. */
export const RETURN_REFRESH_MS = 30_000;

/**
 * Calls `refresh` when the page is looked at again (the phone unlocked, the
 * tab picked), at most once per RETURN_REFRESH_MS. Returns the way to stop.
 */
export const onReturn = (
  page: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  >,
  refresh: () => void,
  now: () => number = Date.now,
) => {
  let last = now();
  const onChange = () => {
    if (page.visibilityState !== "visible") return;
    if (now() - last < RETURN_REFRESH_MS) return;
    last = now();
    refresh();
  };
  page.addEventListener("visibilitychange", onChange);
  return () => page.removeEventListener("visibilitychange", onChange);
};
