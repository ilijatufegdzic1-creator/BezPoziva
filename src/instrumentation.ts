import type { Instrumentation } from "next";

/**
 * Failures no code of ours caught. Next.js has logged them already; this
 * tells us. The route's pattern is sent, never the address that was asked
 * for: ours carry personal links and phone numbers.
 */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { sendErrorAlert } = await import("@/lib/report-error");
  const host = request.headers["x-forwarded-host"] ?? request.headers.host;
  await sendErrorAlert(
    `${context.routePath} (${context.routeType})`,
    error,
    Array.isArray(host) ? host[0] : host,
  );
};
