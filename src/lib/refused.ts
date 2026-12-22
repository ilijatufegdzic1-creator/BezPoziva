import { reportError } from "@/lib/report-error";

export const SAVE_FAILED = "Čuvanje nije uspelo. Pokušajte ponovo.";
export const ADD_FAILED = "Dodavanje nije uspelo. Pokušajte ponovo.";
export const REMOVE_FAILED = "Brisanje nije uspelo. Pokušajte ponovo.";
export const LOAD_FAILED = "Učitavanje nije uspelo. Pokušajte ponovo.";
export const IMAGE_FAILED = "Slika nije sačuvana. Pokušajte ponovo.";

/**
 * An action's answer when the database or the storage did not do its part:
 * whoever is waiting reads `message`, and what really went wrong goes to the
 * log and to us. `scope` as in reportError.
 */
export const refused = (scope: string, error: unknown, message = SAVE_FAILED) => {
  reportError(scope, error);
  return { ok: false as const, error: message };
};
