import { randomBytes } from "node:crypto";
import { headers } from "next/headers";

export const createManageToken = () => randomBytes(24).toString("base64url");

export const manageAppointmentPath = (token: string) =>
  `/termin/${encodeURIComponent(token)}`;

/** Next to it: the same appointment as a file for the client's calendar. */
export const calendarPath = (token: string) =>
  `${manageAppointmentPath(token)}/kalendar`;

export const getAppOrigin = async () => {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").trim();
  if (host) {
    const proto = (h.get("x-forwarded-proto") ?? "https").split(",")[0]?.trim() || "https";
    return `${proto}://${host}`;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
};

export const manageAppointmentUrl = async (token: string) =>
  `${await getAppOrigin()}${manageAppointmentPath(token)}`;
