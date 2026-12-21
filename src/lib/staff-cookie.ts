import { verifyValue } from "@/lib/signed-cookie";
import { isWorkspaceId } from "@/lib/tenant-host";

export const STAFF_COOKIE = "fsdemo_staff";

/** How long a phone stays signed in after opening the link. */
export const STAFF_SESSION_MAX_AGE = 60 * 60 * 24 * 90;

/** Set beside the employee's own cookie, so looking around signs nobody out. */
export const STAFF_PREVIEW_COOKIE = "fsdemo_staff_preview";

/** The admin's look at an employee's page; long enough to look around. */
export const STAFF_PREVIEW_MAX_AGE = 60 * 60 * 2;

/** Stands where the link's fingerprint would: a preview comes from no link. */
export const STAFF_PREVIEW_MARK = "admin-preview-00";

export type StaffSession = {
  employeeId: string;
  workspaceId: string;
  /** Fingerprint of the link the session came from; see staff-session. */
  mark: string;
};

const MARK_RE = /^[A-Za-z0-9_-]{16}$/;

/** Cookie value: `<employee id>:<workspace id>:<link fingerprint>`. */
export const encodeStaffSession = ({
  employeeId,
  workspaceId,
  mark,
}: StaffSession) => `${employeeId}:${workspaceId}:${mark}`;

export const decodeStaffSession = (
  value: string | null | undefined,
): StaffSession | null => {
  const [employeeId, workspaceId, mark, ...rest] = (value ?? "").split(":");
  if (rest.length > 0) return null;
  // Both ids are UUIDs, the same shape isWorkspaceId checks.
  if (!employeeId || !isWorkspaceId(employeeId)) return null;
  if (!workspaceId || !isWorkspaceId(workspaceId)) return null;
  if (!mark || !MARK_RE.test(mark)) return null;
  return { employeeId, workspaceId, mark };
};

export const readStaffSession = (token: string | null | undefined) =>
  decodeStaffSession(verifyValue("staff", token));
