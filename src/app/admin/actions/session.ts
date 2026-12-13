"use server";

import {
  clearAdminRoleCookie,
  getAdminRole,
  setAdminRoleCookie,
} from "@/lib/admin-session";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";
import { safeEqual } from "@/lib/signed-cookie";
import { clearWorkspaceCookie, discardCurrentSandbox } from "@/lib/workspace";

export const loginAdmin = async (password: string) => {
  if (!(await consumeRateLimit("admin-login", 10, 15 * 60))) {
    return { ok: false as const, error: RATE_LIMITED_MESSAGE };
  }
  const ownerPassword = process.env.OWNER_PASSWORD ?? "sef";
  const guestPassword = process.env.ADMIN_PASSWORD ?? "admin123";
  const role = safeEqual(password, ownerPassword)
    ? "owner"
    : safeEqual(password, guestPassword)
      ? "guest"
      : null;
  if (!role) {
    return { ok: false as const, error: "Pogrešna admin lozinka. Demo lozinka: admin123" };
  }

  try {
    await setAdminRoleCookie(role);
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
  const role = await getAdminRole();
  return {
    authenticated: role !== null,
    isOwner: role === "owner",
  };
};
