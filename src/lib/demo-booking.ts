/**
 * What a demo keeps instead of the phone and email a visitor typed. Anyone
 * can open a demo's admin without a password, so real ones must not be there.
 *
 * Both come from the appointment's id: the salon counts clients by phone and
 * allows one booking per email and time, so visitors must not share them.
 * Nothing is ever sent to example.com (see isPlaceholderEmail).
 */
export const DEMO_VISITOR_EMAIL_PATTERN = "gost-%@example.com";

export const demoVisitorContact = (appointmentId: string) => {
  const key = appointmentId.replaceAll("-", "").toLowerCase();
  const digits = String(Number.parseInt(key.slice(0, 8), 16) % 10_000);
  return {
    phone: `060000${digits.padStart(4, "0")}`,
    email: `gost-${key}@example.com`,
  };
};
