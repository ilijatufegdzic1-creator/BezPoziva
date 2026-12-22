import { getAdminRole, setAdminRoleCookie } from "@/lib/admin-session";
import { guestLanding, isOpenDemo } from "@/lib/demo-entry";
import { reportError } from "@/lib/report-error";
import { getSiteWorkspace } from "@/lib/tenant";

export const dynamic = "force-dynamic";

/**
 * Walks a visitor into a demo's admin as a guest, with nothing to type: the
 * guest password was printed on the login page anyway. A guest only ever
 * edits a private copy. On a client's salon this opens nothing and leaves
 * the visitor at the login.
 */
export async function GET(request: Request) {
  let location = "/admin";
  try {
    const site = await getSiteWorkspace();
    if (isOpenDemo(site)) {
      if (!(await getAdminRole())) {
        await setAdminRoleCookie("guest", site.id);
      }
      location = guestLanding(new URL(request.url).searchParams.get("dalje"));
    }
  } catch (error) {
    reportError("[ulaz/demo]", error);
    location = "/admin?lozinka=1";
  }

  // Without a host, so the browser stays on the salon's own address.
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}
