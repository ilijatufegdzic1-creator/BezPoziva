/** What a waiting message knows besides its appointment. */
export type MessageData = {
  email_confirmed: Record<string, never>;
  email_rejected: Record<string, never>;
  email_cancelled: Record<string, never>;
  email_moved: { previousStart: string };
  email_change_not_made: {
    reason: "declined" | "expired";
    requestedStart: string;
  };
  telegram_booking: Record<string, never>;
  telegram_cancelled: Record<string, never>;
  /** `changeId` is the request for another time, a row of its own. */
  telegram_change_request: { changeId: string };
  telegram_moved: { previousStart: string };
  telegram_withdrawn: Record<string, never>;
};

export type MessageKind = keyof MessageData;

/**
 * "sent" also when there is nobody to send to; "rejected" when the address is
 * no good; "obsolete" when the appointment has changed so that the message no
 * longer holds; "failed" for what may pass later.
 */
export type MessageOutcome = "sent" | "rejected" | "obsolete" | "failed";

const MINUTE = 60 * 1000;

/** While a message is being sent nobody else takes it. */
export const SENDING_LEASE_MS = 5 * MINUTE;
export const KEEP_TRYING_MS = 24 * 60 * MINUTE;
/** After this many failures, about half an hour, the salon is told. */
export const TELL_SALON_AFTER = 3;
/**
 * A little under the job's ten minutes, so the next run takes it; what still
 * fails after half an hour is tried once an hour.
 */
export const retryAfterMs = (failures: number) =>
  (failures < TELL_SALON_AFTER ? 8 : 58) * MINUTE;

export const isEmailKind = (kind: MessageKind) => kind.startsWith("email_");

/** What becomes of a message after one attempt. */
export const afterAttempt = (input: {
  kind: MessageKind;
  outcome: MessageOutcome;
  /** Failed attempts before this one. */
  attempts: number;
  createdAtMs: number;
  nowMs: number;
}) => {
  const { kind, outcome, attempts, createdAtMs, nowMs } = input;
  const failures = attempts + (outcome === "failed" ? 1 : 0);
  return {
    tryAgain:
      outcome === "failed" &&
      nowMs + retryAfterMs(failures) - createdAtMs < KEEP_TRYING_MS,
    /** Once per message, so the salon can call the client instead. */
    tellSalon:
      isEmailKind(kind) &&
      (outcome === "rejected" ||
        (outcome === "failed" && failures === TELL_SALON_AFTER)),
  };
};

/**
 * Resend sends one email per key, so a try whose answer never came is not
 * sent twice. The key changes after a few failures, in case a refused try has
 * used it up.
 */
export const emailKey = (messageId: string, attempts: number) =>
  `${messageId}/${Math.floor(attempts / 3)}`;
