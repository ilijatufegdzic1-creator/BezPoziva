import { setAdminRoleCookie } from "@/lib/admin-session";
import { readOwnerLink } from "@/lib/demo-entry";
import { consumeRateLimit } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";
import { getSiteWorkspace } from "@/lib/tenant";
import { clearWorkspaceCookie } from "@/lib/workspace";

export const dynamic = "force-dynamic";

/**
 * The other end of „Uđi kao šef“ on /teren: a pass signed there
 * a moment ago signs this browser in as the owner of this demo. It opens
 * nothing on another salon's host, after its minute is up, or when forged.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  let opened = false;
  try {
    if (await consumeRateLimit("owner-link", 20, 15 * 60)) {
      const workspaceId = readOwnerLink(token);
      const site = await getSiteWorkspace();
      if (
        workspaceId &&
        site.known &&
        site.kind === "canonical" &&
        site.id === workspaceId
      ) {
        await setAdminRoleCookie("owner", site.id);
        // The owner edits the demo itself, not a guest's copy left behind.
        await clearWorkspaceCookie();
        opened = true;
      }
    }
  } catch (error) {
    reportError("[ulaz/vlasnik]", error);
  }

  return new Response(null, {
    status: 303,
    headers: {
      Location: opened ? "/admin/termini" : "/admin?lozinka=1",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
    },
  });
}
