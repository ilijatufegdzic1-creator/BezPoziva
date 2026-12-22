import { consumeRateLimit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";
import { openStaffLink } from "@/lib/staff-session";

export const dynamic = "force-dynamic";

/**
 * An employee's personal link. Signs the browser in and moves on to /tim, so
 * the link itself does not stay in the address bar or the history.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  let opened = false;
  try {
    opened =
      (await consumeRateLimit("staff-link", 30, 15 * 60)) &&
      (await openStaffLink(token));
  } catch (error) {
    reportError("[tim] link", error);
  }

  // Without a host, so the browser stays on the salon's own address: in
  // development the request's URL says localhost whichever salon was opened.
  return new Response(null, {
    status: 303,
    headers: {
      Location: opened ? "/tim" : "/tim?link=nevazeci",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
    },
  });
}
