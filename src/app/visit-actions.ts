"use server";

import { cookies } from "next/headers";
import { isAdminAuthenticated } from "@/lib/admin-session";
import { todayInSalon } from "@/lib/booking";
import { createAdminClient } from "@/lib/supabase/admin";

const VISITOR_COOKIE = "fsdemo_vid";
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const recordPublicVisit = async () => {
  try {
    if (await isAdminAuthenticated()) return;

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

    const supabase = createAdminClient();
    await supabase.from("site_visits").upsert(
      { visitor_id: visitorId, visited_on: todayInSalon() },
      { onConflict: "visitor_id,visited_on", ignoreDuplicates: true },
    );
  } catch {
    // Visit tracking must never break the public site.
  }
};
