import { headers } from "next/headers";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";

export const RATE_LIMITED_MESSAGE =
  "Previše pokušaja. Pokušajte ponovo za nekoliko minuta.";

export const clientIp = async () => {
  const h = await headers();
  return (
    h.get("x-real-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
};

/** Fails open: a broken limiter must never block real customers. */
export const consumeRateLimit = async (
  bucket: string,
  limit: number,
  windowSeconds: number,
) => {
  try {
    const { data, error } = await createAdminClient().rpc(
      "consume_rate_limit",
      {
        p_key: `${bucket}:${await clientIp()}`,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      },
    );
    if (error) {
      reportError(`[rate-limit] ${bucket}`, error.message);
      return true;
    }
    return data !== false;
  } catch (error) {
    reportError(`[rate-limit] ${bucket}`, error);
    return true;
  }
};

export const pruneRateLimits = async () => {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { error } = await createAdminClient()
    .from("rate_limits")
    .delete()
    .lt("window_start", cutoff);
  if (error) throw new Error(error.message);
};
