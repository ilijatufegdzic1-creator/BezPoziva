import adminCekaju from "./shots/admin-cekaju.png";
import adminKlijenti from "./shots/admin-klijenti.png";
import adminLista from "./shots/admin-lista.png";
import adminPomeri from "./shots/admin-pomeri.png";
import adminRaspored from "./shots/admin-raspored.png";
import adminRasporedDesktop from "./shots/admin-raspored-desktop.png";
import adminStatistikaPregled from "./shots/admin-statistika-pregled.png";
import adminStatistikaTrend from "./shots/admin-statistika-trend.png";
import klijentTermin from "./shots/klijent-termin.png";
import klijentUsluge from "./shots/klijent-usluge.png";
import oNama from "./shots/o-nama.jpg";
import pocetnaKrem from "./shots/pocetna-krem.jpg";
import pocetnaPuder from "./shots/pocetna-puder.jpg";
import pocetnaZlatni from "./shots/pocetna-zlatni.jpg";

/**
 * Screenshots of the product, all from the Studio LUNA demo salon. Imported
 * statically so each one carries its size and the page never shifts while
 * they load. The texts in lib/marketing.ts refer to them by these keys.
 */
export const SHOTS = {
  "klijent-usluge": klijentUsluge,
  "klijent-termin": klijentTermin,
  "admin-cekaju": adminCekaju,
  "admin-pomeri": adminPomeri,
  "admin-lista": adminLista,
  "admin-raspored": adminRaspored,
  "admin-raspored-desktop": adminRasporedDesktop,
  "admin-statistika-trend": adminStatistikaTrend,
  "admin-statistika-pregled": adminStatistikaPregled,
  "admin-klijenti": adminKlijenti,
  "o-nama": oNama,
  "pocetna-puder": pocetnaPuder,
  "pocetna-zlatni": pocetnaZlatni,
  "pocetna-krem": pocetnaKrem,
} as const;

export type ShotId = keyof typeof SHOTS;
