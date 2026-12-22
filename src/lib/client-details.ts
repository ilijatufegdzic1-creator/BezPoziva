import { BOOKING_FIELD_LIMITS, isValidEmail, isValidPhone } from "@/lib/booking";

export type ClientDetails = { clientName: string; phone: string; email: string };
export type ClientDetailsErrors = Partial<Record<keyof ClientDetails, string>>;

/** In the order the fields stand in the form. */
export const CLIENT_DETAILS_FIELDS = ["clientName", "phone", "email"] as const;

/** What is wrong with each field; empty when the booking can be sent. */
export const clientDetailsErrors = (
  details: ClientDetails,
): ClientDetailsErrors => {
  const errors: ClientDetailsErrors = {};
  const phone = details.phone.trim();
  const email = details.email.trim();
  if (!details.clientName.trim()) errors.clientName = "Unesite ime i prezime.";
  if (!phone) errors.phone = "Unesite broj telefona.";
  else if (!isValidPhone(phone)) {
    errors.phone = "Broj telefona nije ispravan. Primer: 061 234 5678.";
  }
  if (!email) errors.email = "Unesite email.";
  else if (!isValidEmail(email)) {
    errors.email = "Email nije ispravan. Primer: ime@gmail.com.";
  }
  return errors;
};

// Kept in the visitor's own browser, per address: one salon's site never
// sees what was typed on another's.
const STORAGE_KEY = "bezpoziva:klijent";

/** Reads what was stored; anything that is not whole and valid counts as none. */
export const parseClientDetails = (stored: string | null): ClientDetails | null => {
  if (!stored) return null;
  try {
    const value = JSON.parse(stored) as Partial<Record<string, unknown>> | null;
    const text = (key: keyof ClientDetails) => {
      const field = value?.[key];
      return typeof field === "string"
        ? field.trim().slice(0, BOOKING_FIELD_LIMITS[key])
        : "";
    };
    const details = {
      clientName: text("clientName"),
      phone: text("phone"),
      email: text("email"),
    };
    return Object.keys(clientDetailsErrors(details)).length === 0
      ? details
      : null;
  } catch {
    return null;
  }
};

export const readClientDetails = () => {
  if (typeof window === "undefined") return null;
  try {
    return parseClientDetails(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
};

export const saveClientDetails = (details: ClientDetails) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(details));
  } catch {
    // Private windows may refuse; the booking itself is already made.
  }
};

export const forgetClientDetails = () => {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored then.
  }
};
