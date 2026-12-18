/**
 * Runs `task` once the browser has nothing more urgent to do, or after a
 * short wait where it cannot tell. Returns a function that cancels it, so an
 * effect can return the call directly.
 */
export const onIdle = (task: () => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(task, { timeout: 3000 });
    return () => window.cancelIdleCallback(id);
  }
  const timer = window.setTimeout(task, 1500);
  return () => window.clearTimeout(timer);
};
