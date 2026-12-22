import { createHash } from "node:crypto";
import { after } from "next/server";
import {
  alertKey,
  alertReason,
  formatErrorAlert,
  isExpectedError,
} from "@/lib/error-alert-text";
import { notifyOperatorTelegram, sendGuestEmail } from "@/lib/notify";
import { operatorEmail } from "@/lib/operator-email";
import { createAdminClient } from "@/lib/supabase/admin";

/** The same failure reaches us at most this often. */
const REPEAT_SECONDS = 60 * 60;
/** All our failures together, so an outage does not flood the chat. */
const MAX_PER_HOUR = 15;

/** Used while the database, which counts for every instance, cannot. */
const seenHere = new Map<string, number>();

const isNewHere = (key: string) => {
  const now = Date.now();
  for (const [seen, at] of seenHere) {
    if (now - at >= REPEAT_SECONDS * 1000) seenHere.delete(seen);
  }
  if (seenHere.has(key) || seenHere.size >= MAX_PER_HOUR) return false;
  seenHere.set(key, now);
  return true;
};

const underLimit = async (key: string, limit: number) => {
  const { data, error } = await createAdminClient().rpc("consume_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: REPEAT_SECONDS,
  });
  if (error) throw new Error(error.message);
  return data !== false;
};

/**
 * Anyone can send us an error from a browser, so those have their own, smaller
 * share and can never use up the place of our own failures.
 */
const shareOf = (scope: string) =>
  scope.startsWith("[browser]")
    ? { key: "alert:browser", limit: 5 }
    : { key: "alert:all", limit: MAX_PER_HOUR };

const shouldTell = async (scope: string, key: string) => {
  const hash = createHash("sha256").update(key).digest("base64url").slice(0, 22);
  const share = shareOf(scope);
  try {
    return (
      (await underLimit(`alert:${hash}`, 1)) &&
      (await underLimit(share.key, share.limit))
    );
  } catch {
    return isNewHere(hash);
  }
};

/**
 * Tells us about a failure: Telegram first, email when Telegram does not take
 * it. Production only. Leaves out whatever names a person. Never throws.
 */
export const sendErrorAlert = async (
  scope: string,
  error: unknown,
  where?: string,
) => {
  try {
    if (process.env.VERCEL_ENV !== "production" || isExpectedError(error)) return;
    const reason = alertReason(error);
    if (!(await shouldTell(scope, alertKey(scope, reason)))) return;
    if (await notifyOperatorTelegram(formatErrorAlert({ scope, reason, where }))) {
      return;
    }
    await sendGuestEmail({
      to: operatorEmail(),
      subject: `BezPoziva greška: ${scope}`,
      text: [`Gde: ${scope}`, ...(where ? [`Adresa: ${where}`] : []), `Šta: ${reason}`].join("\n"),
    });
  } catch (alertError) {
    console.error("[alert]", alertError);
  }
};

/**
 * For a failure the code goes on from: writes it to the log, and tells us
 * after the response, so nobody waits for it. `scope` says where it happened,
 * as in "[cron] reminders". What is no failure of ours is left out.
 */
export const reportError = (scope: string, error: unknown) => {
  if (isExpectedError(error)) return;
  console.error(scope, error);
  if (process.env.VERCEL_ENV !== "production") return;
  const send = () => sendErrorAlert(scope, error);
  try {
    after(send);
  } catch {
    // Outside a request there is nothing to wait behind.
    void send();
  }
};
