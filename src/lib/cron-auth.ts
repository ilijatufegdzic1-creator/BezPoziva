import "server-only";

/** Vercel cron calls carry `Authorization: Bearer $CRON_SECRET`. */
export const isCronAuthorized = (request: Request) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization")?.trim() ?? "";
  return header === `Bearer ${secret}`;
};
