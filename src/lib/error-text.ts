import { unstable_isUnrecognizedActionError } from "next/navigation";
import { tellBrowserError } from "@/lib/browser-errors";

/** Thrown in the browser with a text already written for whoever reads it. */
export class ShownError extends Error {}

export const OFFLINE_TEXT =
  "Nema veze sa internetom. Proverite vezu i pokušajte ponovo.";
export const OLD_PAGE_TEXT =
  "Stranica je u međuvremenu osvežena. Učitajte je ponovo.";

/**
 * What to show when a call to the server did not come back with an answer.
 * An error's own message is for us, often in English and about the insides,
 * so people read `fallback` instead; the message still reaches us.
 */
export const errorText = (error: unknown, fallback: string) => {
  if (error instanceof ShownError) return error.message;
  if (unstable_isUnrecognizedActionError(error)) return OLD_PAGE_TEXT;
  if (
    error instanceof TypeError &&
    /failed to fetch|load failed|networkerror|network error|fetch failed/i.test(
      error.message,
    )
  ) {
    return OFFLINE_TEXT;
  }
  tellBrowserError(error);
  return fallback;
};
