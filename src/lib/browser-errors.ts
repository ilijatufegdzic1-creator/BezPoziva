/** Where the browser sends what went wrong on the page. */
export const BROWSER_ERROR_PATH = "/api/browser-error";

const MAX_PER_PAGE = 3;

export type BrowserError = { message: string; at: string; page: string };

/** The first of our files in a stack; Chrome keeps the `?dpl=…` Vercel adds. */
const placeOf = (stack: string) => {
  const found = stack.match(/\/([\w.~-]+\.js)(?:\?[^\s:()]*)?(:\d+:\d+)/);
  return found ? `${found[1]}${found[2]}`.slice(0, 100) : "";
};

/**
 * Not worth telling: the visitor's connection dropped, another site's or an
 * extension's script failed, or the browser only complained.
 */
const NOISE =
  /^script error\.?$|resizeobserver loop|failed to fetch|load failed|networkerror|network error|fetch failed|loading (?:css )?chunk|error loading dynamically|importing a module script failed|abort|extension:\/\//i;

/**
 * What is sent about an error, or null when there is nothing to tell. Only
 * the first part of the address goes with it: what follows can be a personal
 * link or a phone number.
 */
export const browserErrorOf = (
  error: unknown,
  pathname: string,
): BrowserError | null => {
  // The server had this one, and has told us already.
  if ((error as { digest?: unknown } | null)?.digest) return null;
  const message =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === "string"
        ? error
        : "";
  const stack = (error instanceof Error && error.stack) || "";
  if (!message || NOISE.test(message.replace(/^\w*Error: /, "")) || NOISE.test(message)) {
    return null;
  }
  if (/extension:\/\//i.test(stack)) return null;
  return {
    message: message.slice(0, 300),
    at: placeOf(stack),
    page: `/${pathname.split("/")[1] ?? ""}`,
  };
};

const told = new Set<string>();

/** Tells us about an error on this page; each once, a few at most. */
export const tellBrowserError = (error: unknown) => {
  try {
    const found = browserErrorOf(error, window.location.pathname);
    if (!found || told.has(found.message) || told.size >= MAX_PER_PAGE) return;
    told.add(found.message);
    void fetch(BROWSER_ERROR_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(found),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Telling us must never be what breaks the page.
  }
};
