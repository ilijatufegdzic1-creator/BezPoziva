import { MARKETING_CONTACT_URL } from "@/lib/marketing";

export const OFFER_PUBLIC_BUTTON_LABEL = "Admin";
export const OFFER_ADMIN_BUTTON_LABEL = "Klijent stranica";
export const OFFER_CLIENT_LINK_LABEL = "Link do klijentske stranice";
export const OFFER_ADMIN_LINK_LABEL = "Link do Admin stranice";
export const OFFER_REQUEST_LABEL = "Želim ovakav sajt";
export const OFFER_REQUEST_HREF = MARKETING_CONTACT_URL;

export const OFFER_TITLE = "Vaš salon, online zakazivanje";
export const OFFER_SUBTITLE =
  "Ovo je BezPoziva demo — klijenti zakazuju sami, Vi vodite termine iz admina.";
export const OFFER_DEMO_ADMIN_NOTE =
  'Dugme "Admin" neće stajati kod Vas na sajtu, ono je tu radi olakšavanje navigacije na ovoj demo verziji.';

export const OFFER_SETUP_PRICE = "100 €";
export const OFFER_SETUP_WAIVED = "0 €";
export const OFFER_MONTHLY_PRICE = "40 €";
export const OFFER_YEARLY_PRICE = "400 €";
export const OFFER_YEARLY_FULL = "480 €";

export const OFFER_OUTCOMES = [
  {
    text: "Klijenti zakazuju 24/7 sa telefona, bez poziva i poruka.",
  },
  {
    text: "Na telefon Vam stigne obaveštenje čim neko pošalje zahtev.",
    sampleImage: "/telegram-notice.png?v=3",
    sampleImageAlt: "Primer obaveštenja na telefonu",
    sampleButton: "Prikaži primer",
  },
] as const;

export const OFFER_SETUP_ITEMS = [
  {
    title: "Sajt kao ovaj demo",
    body: "Pomažemo Vam u podešavanju Vašeg salona (usluge, zaposleni, izgled, admin).",
  },
  {
    title: "Sami menjate sve",
    body: "Cene, termine i akcije, bez programera.",
  },
] as const;

export const OFFER_SUBSCRIPTION_ITEMS = [
  {
    title: "Hosting sajta",
    body: "Sajt je online 24/7, sa Vašim domenom.",
  },
  {
    title: "Baza rezervacija",
    body: "Termini, klijenti i kalendar se čuvaju.",
  },
  {
    title: "Notifikacije",
    body: "Poruka na telefon čim stigne zahtev, email klijentu kad potvrdite i podsetnik pred termin.",
  },
  {
    title: "Održavanje",
    body: "Sajt radi, sitni popravci i podrška.",
  },
] as const;

export const OFFER_DOMAIN_NOTE =
  "Domen nije u ceni. Ako ga nemate, obično je oko 10 € godišnje.";

export const OFFER_BENEFITS = [
  {
    title: "Nema više poruka i poziva.",
    body: "Klijent sam izabere uslugu, zaposlenog i termin.",
  },
  {
    title: "Bez sudara termina.",
    body: "Kalendar i potvrda iz admina, klijent dobije email.",
  },
  {
    title: "Promocija na sajtu.",
    body: "Slika, tekst i nova cena — vidi se odmah, nestaje kad istekne.",
  },
  {
    title: "Izgled koji je Vaš.",
    body: "Boje, fontovi, fotka i naziv menjate kad god želite.",
  },
] as const;
