"use server";

import {
  clearAdminRoleCookie,
  getAdminRole,
  setAdminRoleCookie,
  type AdminRole,
} from "@/lib/admin-session";
import { verifyPassword } from "@/lib/password";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";
import { safeEqual } from "@/lib/signed-cookie";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteWorkspace, type SiteWorkspace } from "@/lib/tenant";
import { clearWorkspaceCookie, discardCurrentSandbox } from "@/lib/workspace";

/** Shown on the demo login page, so anyone can try the admin. */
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
    console.error("[loginAdmin]", error);
    return { ok: false as const, error: "Prijava trenutno nije moguća." };
  }
  if (!role) {
    return {
      ok: false as const,
      error:
        site.kind === "client"
          ? "Pogrešna lozinka."
          : `Pogrešna admin lozinka. Demo lozinka: ${DEMO_GUEST_PASSWORD}`,
    };
  }

  try {
    await setAdminRoleCookie(role, site.id);
  } catch (error) {
    console.error("[loginAdmin]", error);
    return { ok: false as const, error: "Prijava trenutno nije moguća." };
  }

  if (role === "owner") {
    await clearWorkspaceCookie();
  }

  return { ok: true as const, isOwner: role === "owner" };
};

export const logoutAdmin = async () => {
  const role = await getAdminRole();
  if (role === "guest") {
    await discardCurrentSandbox();
  }
  await clearAdminRoleCookie();
};

export const getAdminSession = async () => {
  const [role, site] = await Promise.all([getAdminRole(), getSiteWorkspace()]);
  return {
    authenticated: role !== null,
    isOwner: role === "owner",
    /** One of our demos: the login page shows the guest password. */
    isDemo: site.kind === "canonical",
    demoPassword: site.kind === "canonical" ? DEMO_GUEST_PASSWORD : "",
  };
};
