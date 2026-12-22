import "server-only";

import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { isAdminAuthenticated } from "@/lib/admin-session";
import { signValue } from "@/lib/signed-cookie";
import {
  STAFF_COOKIE,
  STAFF_PREVIEW_COOKIE,
  STAFF_PREVIEW_MARK,
  STAFF_PREVIEW_MAX_AGE,
  STAFF_SESSION_MAX_AGE,
  encodeStaffSession,
  readStaffSession,
} from "@/lib/staff-cookie";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteWorkspace, type SiteWorkspace } from "@/lib/tenant";
import { getAdminWorkspaceId } from "@/lib/workspace";

type Db = ReturnType<typeof createAdminClient>;

/** `last_seen_at` is for the owner's eyes; once in a while is enough. */
const SEEN_EVERY_MS = 5 * 60 * 1000;

/**
 * Ties a session to the link that opened it without keeping the link in the
 * cookie. When the owner revokes or replaces the link, the fingerprint no
 * longer matches and the phone is signed out on its next request.
 */
const linkMark = (token: string) =>
  createHash("sha256").update(token).digest("base64url").slice(0, 16);

/**
 * Whether a salon's employees may be reached through this host. A client
 * host serves only its own salon. A demo host also serves its guests' own
 * copies, so a link made while trying the demo works on any phone.
 */
const hostServes = async (
  supabase: Db,
  site: SiteWorkspace,
  workspaceId: string,
) => {
  if (workspaceId === site.id) return true;
  if (site.kind !== "canonical") return false;
  const { data, error } = await supabase
    .from("demo_workspaces")
    .select("id")
    .eq("id", workspaceId)
    .eq("kind", "sandbox")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
};

/**
 * Opens a personal link: finds whose it is, and signs this browser in as
 * that employee. False when the link is unknown, revoked, or belongs to a
 * salon this host does not serve. Call only where cookies may be set.
 */
export const openStaffLink = async (token: string) => {
  const value = token.trim();
  if (!value || value.length > 100) return false;
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("employee_access")
    .select("employee_id, workspace_id")
    .eq("token", value)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return false;
  const workspaceId = data.workspace_id as string;
  const site = await getSiteWorkspace();
  if (!(await hostServes(supabase, site, workspaceId))) return false;

  (await cookies()).set(
    STAFF_COOKIE,
    signValue(
      "staff",
      encodeStaffSession({
        employeeId: data.employee_id as string,
        workspaceId,
        mark: linkMark(value),
      }),
      STAFF_SESSION_MAX_AGE,
    ),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: STAFF_SESSION_MAX_AGE,
      secure: process.env.NODE_ENV === "production",
    },
  );
  return true;
};

export const clearStaffCookie = async () => {
  (await cookies()).delete(STAFF_COOKIE);
};

/** Lets this browser see /tim as that employee while its admin session lasts. */
export const setStaffPreview = async (
  employeeId: string,
  workspaceId: string,
) => {
  (await cookies()).set(
    STAFF_PREVIEW_COOKIE,
    signValue(
      "staff",
      encodeStaffSession({ employeeId, workspaceId, mark: STAFF_PREVIEW_MARK }),
      STAFF_PREVIEW_MAX_AGE,
    ),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: STAFF_PREVIEW_MAX_AGE,
      secure: process.env.NODE_ENV === "production",
    },
  );
};

export const clearStaffPreview = async () => {
  (await cookies()).delete(STAFF_PREVIEW_COOKIE);
};

/**
 * The preview this browser has open. It is worth only as much as the admin
 * session beside it: signed out, or on another salon, there is none.
 */
const readPreview = async () => {
  const session = readStaffSession(
    (await cookies()).get(STAFF_PREVIEW_COOKIE)?.value,
  );
  if (!session || session.mark !== STAFF_PREVIEW_MARK) return null;
  if (!(await isAdminAuthenticated())) return null;
  return (await getAdminWorkspaceId()) === session.workspaceId ? session : null;
};

/**
 * The employee this request belongs to, or null. Checked against the stored
 * link on every request, so revoking it takes effect at once.
 */
export const getStaffSession = cache(async () => {
  const preview = await readPreview();
  if (preview) {
    return {
      employeeId: preview.employeeId,
      workspaceId: preview.workspaceId,
      isClientSalon: (await getSiteWorkspace()).kind === "client",
      preview: true,
    };
  }
  const session = readStaffSession((await cookies()).get(STAFF_COOKIE)?.value);
  if (!session) return null;
  const supabase = createAdminClient();
  const [site, access] = await Promise.all([
    getSiteWorkspace(),
    supabase
      .from("employee_access")
      .select("token, last_seen_at")
      .eq("employee_id", session.employeeId)
      .eq("workspace_id", session.workspaceId)
      .maybeSingle(),
  ]);
  if (access.error) throw new Error(access.error.message);
  if (!access.data) return null;
  if (linkMark(access.data.token as string) !== session.mark) return null;
  if (!(await hostServes(supabase, site, session.workspaceId))) return null;

  const seen = access.data.last_seen_at
    ? new Date(access.data.last_seen_at as string).getTime()
    : 0;
  if (Date.now() - seen > SEEN_EVERY_MS) {
    // Not worth failing the page over.
    await supabase
      .from("employee_access")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("employee_id", session.employeeId);
  }
  return {
    employeeId: session.employeeId,
    workspaceId: session.workspaceId,
    /** A paying salon, as opposed to a demo or a guest's copy of one. */
    isClientSalon: site.kind === "client",
    /** The admin looking at the page, not the employee. */
    preview: false,
  };
});
