import { cookies } from "next/headers";
import { after } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-session";
import { todayInSalon } from "@/lib/booking";
import { isCountedVisit } from "@/lib/counted-visit";
import { clientIp } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteWorkspace } from "@/lib/tenant";
import { dailyVisitorId } from "@/lib/visitor-id";

/** Set for a year by earlier versions; nothing reads it any more. */
const OLD_VISITOR_COOKIE = "fsdemo_vid";

/**
 * Counts one public visit per visitor per day, without a cookie. The page
 * calls this with a plain fetch, not a Server Action, so it never queues
 * ahead of the booking actions; the database write runs after the response
 * is sent.
 */
export async function POST(request: Request) {
  try {
    const store = await cookies();
    if (store.has(OLD_VISITOR_COOKIE)) store.delete(OLD_VISITOR_COOKIE);

    if (!isCountedVisit(request) || (await isAdminAuthenticated())) {
      return new Response(null, { status: 204 });
    }

    const visitedOn = todayInSalon();
    const workspaceId = (await getSiteWorkspace()).id;
    const visitorId = dailyVisitorId({
      day: visitedOn,
      workspaceId,
      ip: await clientIp(),
      userAgent: request.headers.get("user-agent") ?? "",
    });
    after(async () => {
      try {
        await createAdminClient().from("site_visits").upsert(
          {
            visitor_id: visitorId,
            visited_on: visitedOn,
            workspace_id: workspaceId,
          },
          { onConflict: "visitor_id,visited_on", ignoreDuplicates: true },
        );
      } catch {
        // Visit tracking must never break the public site.
      }
    });
  } catch {
    // Same as above: a failed count is not worth an error.
  }
  return new Response(null, { status: 204 });
}
