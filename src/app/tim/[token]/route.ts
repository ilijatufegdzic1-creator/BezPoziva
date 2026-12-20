import { NextResponse, type NextRequest } from "next/server";
import { consumeRateLimit } from "@/lib/rate-limit";
import { openStaffLink } from "@/lib/staff-session";

export const dynamic = "force-dynamic";

/**
 * An employee's personal link. Signs the browser in and moves on to /tim, so
 * the link itself does not stay in the address bar or the history.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const target = request.nextUrl.clone();
  target.pathname = "/tim";
  target.search = "";

  let opened = false;
  try {
    opened =
      (await consumeRateLimit("staff-link", 30, 15 * 60)) &&
      (await openStaffLink(token));
  } catch (error) {
    console.error("[tim] link", error);
  }
  if (!opened) target.searchParams.set("link", "nevazeci");

  const response = NextResponse.redirect(target, 303);
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Cache-Control", "no-store");
  return response;
}
