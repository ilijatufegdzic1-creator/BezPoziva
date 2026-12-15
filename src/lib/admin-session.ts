import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  encodeAdminSession,
  readAdminSession,
  type AdminRole,
} from "@/lib/admin-cookie";
import { signValue } from "@/lib/signed-cookie";
import { getSiteWorkspace } from "@/lib/tenant";

export { ADMIN_COOKIE, type AdminRole };

const ADMIN_SESSION_MAX_AGE = 60 * 60 * 12;

/**
 * Role for the salon this host belongs to. A session opened on one salon is
 * worth nothing on another, even though every salon runs on the same code.
 */
export const getAdminRole = async (): Promise<AdminRole | null> => {
  const session = readAdminSession((await cookies()).get(ADMIN_COOKIE)?.value);
  if (!session) return null;
  const site = await getSiteWorkspace();
  if (session.workspaceId !== site.id) return null;
  // A client salon has no demo guests.
  if (site.kind === "client" && session.role !== "owner") return null;
  return session.role;
};

export const isAdminAuthenticated = async () =>
  (await getAdminRole()) !== null;

export const isOwnerSession = async () => (await getAdminRole()) === "owner";

export const requireAdmin = async () => {
  if (!(await isAdminAuthenticated())) {
    throw new Error("Unauthorized");
  }
};

export const setAdminRoleCookie = async (
  role: AdminRole,
  workspaceId: string,
) => {
  (await cookies()).set(
    ADMIN_COOKIE,
    signValue(
      "admin",
      encodeAdminSession(role, workspaceId),
      ADMIN_SESSION_MAX_AGE,
    ),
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
