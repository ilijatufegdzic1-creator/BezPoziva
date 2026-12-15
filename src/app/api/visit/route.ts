import { cookies } from "next/headers";
import { after } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-session";
import { todayInSalon } from "@/lib/booking";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteWorkspace } from "@/lib/tenant";

const VISITOR_COOKIE = "fsdemo_vid";
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Counts one public visit per visitor per day. The page calls this with a
 * plain fetch, not a Server Action, so it never queues ahead of the booking
 * actions; the database write runs after the response is sent.
 */
export async function POST() {
  try {
    if (await isAdminAuthenticated()) {
      return new Response(null, { status: 204 });
    }

    const store = await cookies();
    let visitorId = store.get(VISITOR_COOKIE)?.value ?? "";
    if (!UUID_RE.test(visitorId)) {
      visitorId = crypto.randomUUID();
      store.set(VISITOR_COOKIE, visitorId, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    const visitedOn = todayInSalon();
    const workspaceId = (await getSiteWorkspace()).id;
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
