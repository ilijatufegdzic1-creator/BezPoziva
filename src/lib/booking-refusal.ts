export const SLOT_TAKEN_MESSAGE = "Termin više nije slobodan.";

/** The same name and email already have an appointment at that time. */
export const ALREADY_BOOKED_MESSAGE =
  "Na ovo ime već postoji termin u to vreme. Ako zakazujete za još nekoga, upišite ime te osobe.";

/**
 * What a client is told when the database did not save their booking; null
 * for a failure it has no words for. Only the same request sent twice is
 * known to be saved already. The same name and email at that time may be a
 * second person booked under the first one's name, so that must not look as
 * if it went through.
 */
export const bookingRefusal = (error: {
  code?: string;
  message: string;
  details?: string | null;
}) => {
  const text = `${error.message} ${error.details ?? ""}`;
  if (error.code === "P0001" || text.includes("slot_taken")) {
    return { ok: false as const, error: SLOT_TAKEN_MESSAGE };
  }
  if (error.code !== "23505") return null;
  if (/appointments_pkey/i.test(text)) {
    return { ok: true as const, confirmed: false };
  }
  return {
    ok: false as const,
    error: /appointments_email_start_active_key/i.test(text)
      ? ALREADY_BOOKED_MESSAGE
      : SLOT_TAKEN_MESSAGE,
  };
};
