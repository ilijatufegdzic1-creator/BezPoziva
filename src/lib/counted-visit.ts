import { userAgent } from "next/server";

/**
 * Only people on the published sites count: not our own work on localhost
 * and previews, which share the database, and not search engines or the
 * browser that photographs each deployment.
 */
export const isCountedVisit = (request: Request) =>
  process.env.VERCEL_ENV === "production" &&
  !userAgent(request).isBot &&
  !/headless/i.test(request.headers.get("user-agent") ?? "");
