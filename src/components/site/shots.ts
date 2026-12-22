import adminKlijenti from "./shots/admin-klijenti.png";
import adminRasporedDesktop from "./shots/admin-raspored-desktop.png";
import klijentTermin from "./shots/klijent-termin.png";
import klijentUsluge from "./shots/klijent-usluge.png";
import oNama from "./shots/o-nama.jpg";

/**
 * Screenshots of the product, all from the Studio LUNA demo salon. Imported
 * statically so each one carries its size and the page never shifts while
 * they load. The texts in lib/marketing.ts refer to them by these keys.
 */
export const SHOTS = {
  "klijent-usluge": klijentUsluge,
  "klijent-termin": klijentTermin,
  "admin-raspored-desktop": adminRasporedDesktop,
  "admin-klijenti": adminKlijenti,
  "o-nama": oNama,
} as const;

export type ShotId = keyof typeof SHOTS;
