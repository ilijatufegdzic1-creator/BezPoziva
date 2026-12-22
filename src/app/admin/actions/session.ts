"use server";

import {
  clearAdminRoleCookie,
  getAdminRole,
  setAdminRoleCookie,
  type AdminRole,
} from "@/lib/admin-session";
import { isOpenDemo } from "@/lib/demo-entry";
import { verifyPassword } from "@/lib/password";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";
import { reportError } from "@/lib/report-error";
import { safeEqual } from "@/lib/signed-cookie";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteWorkspace, type SiteWorkspace } from "@/lib/tenant";
import { clearWorkspaceCookie, discardCurrentSandbox } from "@/lib/workspace";

/**
 * Still accepted on a demo's login form. Nobody has to type it any more:
 * a visitor walks into a demo's admin as a guest (see /ulaz/demo).
 */
const DEMO_GUEST_PASSWORD = "admin123";

const salonPasswordMatches = async (workspaceId: string, password: string) => {
  const { data, error } = await createAdminClient()
    .from("salon_accounts")
    .select("password_hash")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return verifyPassword(password, data?.password_hash as string | null);
};

/**
 * OWNER_PASSWORD opens every salon: it is how we set a salon up and help its
 * owner. A client salon otherwise accepts only its own password; a demo
 * accepts the public guest password, which edits a private sandbox.
 */
const roleForPassword = async (
  site: SiteWorkspace,
  password: string,
): Promise<AdminRole | null> => {
  const master = process.env.OWNER_PASSWORD?.trim() ?? "";
  if (master && safeEqual(password, master)) return "owner";
  if (site.kind === "client") {
    return (await salonPasswordMatches(site.id, password)) ? "owner" : null;
  }
  const guest = process.env.ADMIN_PASSWORD?.trim() || DEMO_GUEST_PASSWORD;
  return safeEqual(password, guest) ? "guest" : null;
};

export const loginAdmin = async (password: string) => {
  const site = await getSiteWorkspace();
  if (!(await consumeRateLimit(`admin-login:${site.id}`, 10, 15 * 60))) {
    return { ok: false as const, error: RATE_LIMITED_MESSAGE };
  }

  let role: AdminRole | null;
  try {
    role = await roleForPassword(site, password);
  } catch (error) {
    reportError("[loginAdmin]", error);
    return { ok: false as const, error: "Prijava trenutno nije moguća." };
  }
  if (!role) {
    return {
      ok: false as const,
      error: "Pogrešna lozinka.",
    };
  }

  try {
    await setAdminRoleCookie(role, site.id);
  } catch (error) {
    reportError("[loginAdmin]", error);
    return { ok: false as const, error: "Prijava trenutno nije moguća." };
  }

  if (role === "owner") {
    await clearWorkspaceCookie();
  }

  return { ok: true as const, isOwner: role === "owner" };
};

/**
 * Signs out and says where to go next. A demo's /admin would walk the
 * visitor straight back in as a guest, so there it is the salon's page.
 */
export const logoutAdmin = async () => {
  const [role, site] = await Promise.all([getAdminRole(), getSiteWorkspace()]);
  if (role === "guest") {
    await discardCurrentSandbox();
  }
  await clearAdminRoleCookie();
  return { next: isOpenDemo(site) ? "/" : "/admin" };
};

export const getAdminSession = async () => {
  const [role, site] = await Promise.all([getAdminRole(), getSiteWorkspace()]);
  return {
    authenticated: role !== null,
    isOwner: role === "owner",
    /** One of our demos. */
    isDemo: site.kind === "canonical",
    /** A demo anyone may walk into as a guest, with no password. */
    openDemo: isOpenDemo(site),
  };
};
