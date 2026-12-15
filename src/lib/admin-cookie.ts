import { verifyValue } from "@/lib/signed-cookie";
import { isWorkspaceId } from "@/lib/tenant-host";

export const ADMIN_COOKIE = "fsdemo_admin";
export type AdminRole = "owner" | "guest";

export type AdminSession = { role: AdminRole; workspaceId: string };

/** Cookie value: `<role>:<workspace id>`. */
export const encodeAdminSession = (role: AdminRole, workspaceId: string) =>
  `${role}:${workspaceId}`;

export const decodeAdminSession = (
  value: string | null | undefined,
): AdminSession | null => {
  const [role, workspaceId, ...rest] = (value ?? "").split(":");
  if (rest.length > 0) return null;
  if (role !== "owner" && role !== "guest") return null;
  if (!workspaceId || !isWorkspaceId(workspaceId)) return null;
  return { role, workspaceId };
};

export const readAdminSession = (token: string | null | undefined) =>
  decodeAdminSession(verifyValue("admin", token));

/**
 * Signature and shape only. The proxy uses this as a cheap gate; it does not
 * know which salon the host belongs to, so pages and actions must go through
 * `getAdminRole` in admin-session.
 */
export const parseAdminRole = (
  token: string | null | undefined,
): AdminRole | null => readAdminSession(token)?.role ?? null;
