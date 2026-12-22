import { escapeHtml } from "@/lib/notify";

/** Longest reason shown in an alert; the log has the whole error. */
const MAX_REASON = 300;

/**
 * A text from an error without anything that says who somebody is or lets
 * somebody in: addresses, emails, phone numbers, ids and personal links.
 */
export const withoutPersonalData = (text: string) =>
  text
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+/g, "[email]")
    .replace(/\/(termin|tim|ulaz\/vlasnik|klijenti)\/[^\s/?"')]+/gi, "/$1/[…]")
    .replace(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi, "[id]")
    .replace(/\+?\d[\d\s/().-]{6,}\d/g, "[broj]")
    .replace(/\b(?=[\w-]*\d)[\w-]{24,}\b/g, "[oznaka]")
    // Postgres repeats the row's values here: „Key (email)=(…)“.
    .replace(/=\([^)]*\)/g, "=(…)");

/** What an error says, in one line; database errors are plain objects. */
export const errorReason = (error: unknown): string => {
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const { name, message, code } = error as {
      name?: unknown;
      message?: unknown;
      code?: unknown;
    };
    if (typeof message === "string" && message) {
      const kind =
        typeof code === "string" && code
          ? code
          : typeof name === "string" && name !== "Error"
            ? name
            : "";
      return kind ? `${kind}: ${message}` : message;
    }
  }
  return "Nepoznata greška";
};

/** The reason as it may leave our servers: short, one line, nobody's data. */
export const alertReason = (error: unknown) => {
  const text = withoutPersonalData(errorReason(error))
    .replace(/\s+/g, " ")
    .trim();
  return text.length > MAX_REASON ? `${text.slice(0, MAX_REASON)}…` : text;
};

/** The same failure has the same key, whichever appointment it was about. */
export const alertKey = (scope: string, reason: string) =>
  `${scope}|${reason}`.replace(/\d+/g, "#").toLowerCase();

/**
 * Not failures of ours: Next.js steers with thrown values, a session runs
 * out, a visitor closes the page, and a page left open over a new version
 * calls an action that is gone.
 */
export const isExpectedError = (error: unknown) => {
  const digest = (error as { digest?: unknown } | null)?.digest;
  if (
    typeof digest === "string" &&
    /^(NEXT_|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT)/.test(digest)
  ) {
    return true;
  }
  return /^Unauthorized$|Failed to find Server Action|ResponseAborted|^(AbortError|aborted)\b|The user aborted a request/i.test(
    errorReason(error),
  );
};

export const formatErrorAlert = (input: {
  scope: string;
  reason: string;
  where?: string;
}) =>
  [
    `<b>${escapeHtml("Greška na sajtu")}</b>`,
    "",
    `<b>Gde</b>: ${escapeHtml(input.scope)}`,
    ...(input.where ? [`<b>Adresa</b>: ${escapeHtml(input.where)}`] : []),
    `<b>Šta</b>: ${escapeHtml(input.reason)}`,
    "",
    escapeHtml("Ako se ponovi, javljamo opet najranije za sat vremena."),
  ].join("\n");
