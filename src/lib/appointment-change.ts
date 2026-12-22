import { formatTime, toDateKey } from "@/lib/booking";
import { formatEventWhen } from "@/lib/salon-events";

/**
 * A client's request for another time. The appointment stays confirmed where
 * it is; the request waits beside it as a row of its own that holds the new
 * time (see the migration appointment_change_requests).
 */

const MINUTE = 60_000;

/** The salon answers at least this long before the earlier of the two times. */
const ANSWER_BEFORE_MS = 120 * MINUTE;
/** But never gets less than this, unless the earlier time comes first. */
const LEAST_TO_ANSWER_MS = 30 * MINUTE;

/**
 * Until when the salon can answer. After that the old time stands, so the
 * client must know it while there is still time to come to it.
 */
export const changeAnswerDeadline = (
  currentStart: Date,
  requestedStart: Date,
  now: Date = new Date(),
) => {
  const first = Math.min(currentStart.getTime(), requestedStart.getTime());
  const deadline = Math.max(
    first - ANSWER_BEFORE_MS,
    now.getTime() + LEAST_TO_ANSWER_MS,
  );
  return new Date(Math.min(deadline, first));
};

/**
 * "sa 10:30 na 12:00", with the days written out when they differ:
 * "sa sre 23. dec u 10:30 na čet 24. dec u 12:00". Empty without both times.
 */
export const changeLabel = (fromIso: string, toIso: string) => {
  const from = new Date(fromIso);
  const to = new Date(toIso);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return "";
  return toDateKey(from) === toDateKey(to)
    ? `sa ${formatTime(from)} na ${formatTime(to)}`
    : `sa ${formatEventWhen(fromIso)} na ${formatEventWhen(toIso)}`;
};

/** What the salon is asked before it turns a change down. */
export const DECLINE_CHANGE_QUESTION = {
  title: "Odbiti promenu termina?",
  message:
    "Klijentu ostaje dosadašnji termin, a traženo vreme se oslobađa za druge.",
  confirmLabel: "Odbij promenu",
  cancelLabel: "Nazad",
} as const;

export const CHANGE_EXPIRED_ERROR =
  "Rok za odgovor je prošao. Klijentu ostaje dosadašnji termin.";
