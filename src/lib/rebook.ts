/** What a link to the booking steps may choose ahead of the visitor. */
export type BookingPreselect = { serviceIds: string[]; staffId: string | null };

type Params = Record<string, string | string[] | undefined>;

const MAX_SERVICES = 10;

/** The booking steps with these services and this employee already chosen. */
export const rebookPath = (serviceIds: string[], staffId: string | null) => {
  const params = new URLSearchParams({ rezervisi: "1" });
  if (serviceIds.length > 0) params.set("usluge", serviceIds.join(","));
  if (staffId) params.set("zaposleni", staffId);
  return `/?${params.toString().replaceAll("%2C", ",")}`;
};

/**
 * Reads the choice back from the address. What no longer exists at the salon
 * is dropped later, against its real services and employees.
 */
export const parsePreselect = (params: Params): BookingPreselect | null => {
  const first = (value: Params[string]) =>
    (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  const serviceIds = [
    ...new Set(
      first(params.usluge)
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ].slice(0, MAX_SERVICES);
  if (serviceIds.length === 0) return null;
  return { serviceIds, staffId: first(params.zaposleni) || null };
};
