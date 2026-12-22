import { isCountedVisit } from "@/lib/counted-visit";
import { withoutPersonalData } from "@/lib/error-alert-text";
import { consumeRateLimit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";

const MAX_BODY = 2_000;

const field = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

/**
 * An error in a visitor's browser, see browser-errors.ts. Anyone can call
 * this, so little is taken, little is believed, and the answer says nothing.
 */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  if (
    !isCountedVisit(request) ||
    request.headers.get("sec-fetch-site") !== "same-origin"
  ) {
    return done;
  }
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return done;
    const body = JSON.parse(text) as Record<string, unknown> | null;
    const message = field(body?.message, 300);
    const page = field(body?.page, 40);
    if (!message || !/^\/[\w-]*$/.test(page)) return done;
    if (!(await consumeRateLimit("browser-error", 10, 60 * 60))) return done;
    const at = field(body?.at, 100);
    reportError(
      `[browser] ${page}`,
      withoutPersonalData(at ? `${message} (${at})` : message),
    );
  } catch {
    // Not JSON: not from our pages.
  }
  return done;
}
