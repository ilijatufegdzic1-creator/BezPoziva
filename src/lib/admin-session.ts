import { cookies } from "next/headers";
import { signValue, verifyValue } from "@/lib/signed-cookie";

export const ADMIN_COOKIE = "fsdemo_admin";
const ADMIN_SESSION_MAX_AGE = 60 * 60 * 12;
export type AdminRole = "owner" | "guest";

export const parseAdminRole = (
  token: string | null | undefined,
): AdminRole | null => {
  const value = verifyValue("admin", token);
  return value === "owner" || value === "guest" ? value : null;
};

export const getAdminRole = async (): Promise<AdminRole | null> =>
  parseAdminRole((await cookies()).get(ADMIN_COOKIE)?.value);

export const isAdminAuthenticated = async () =>
  (await getAdminRole()) !== null;

export const isOwnerSession = async () => (await getAdminRole()) === "owner";

export const requireAdmin = async () => {
  if (!(await isAdminAuthenticated())) {
    throw new Error("Unauthorized");
  }
};

export const setAdminRoleCookie = async (role: AdminRole) => {
  (await cookies()).set(
    ADMIN_COOKIE,
    signValue("admin", role, ADMIN_SESSION_MAX_AGE),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: ADMIN_SESSION_MAX_AGE,
      secure: process.env.NODE_ENV === "production",
    },
  );
};

export const clearAdminRoleCookie = async () => {
  (await cookies()).delete(ADMIN_COOKIE);
};
