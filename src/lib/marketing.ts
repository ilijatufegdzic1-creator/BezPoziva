import type { ThemeColors } from "@/lib/theme";

export const BRAND_NAME = "BezPoziva";

export const marketingTheme: ThemeColors = {
  background: "#F5E8CC",
  accent: "#F34E3D",
  foreground: "#55263D",
  accentHover: "#E04232",
  accentMuted: "#C98A7E",
  accentText: "#F34E3D",
  surface: "#55263D",
  muted: "#7A5466",
  onAccent: "#FFF8EC",
  glow: "#F8D8C0",
};

export const MARKETING_SITE_URL =
  process.env.NEXT_PUBLIC_MARKETING_URL?.trim() || "https://www.bezpoziva.rs";

const MARKETING_HOSTS = new Set(["bezpoziva.rs", "www.bezpoziva.rs"]);

/** Server-only: MARKETING_HOST is not exposed to the client bundle. */
export const isMarketingHost = (hostHeader: string) => {
  const hostname = hostHeader.split(":")[0]?.toLowerCase() ?? "";
  if (MARKETING_HOSTS.has(hostname)) return true;
  return process.env.MARKETING_HOST?.trim() === "1";
};
export const MARKETING_CONTACT_URL = `${MARKETING_SITE_URL.replace(/\/$/, "")}/kontakt`;

export const HAIR_DEMO_URL =
  process.env.NEXT_PUBLIC_HAIR_DEMO_URL?.trim() ||
  "https://frizer-demo.bezpoziva.rs";
export const BEAUTY_DEMO_URL =
  process.env.NEXT_PUBLIC_BEAUTY_DEMO_URL?.trim() ||
  "https://kozmeticki-demo.bezpoziva.rs";

export const MARKETING_NAV = [
  { href: "#funkcije", label: "Funkcije" },
  { href: "#demo", label: "Demo" },
  { href: "#cene", label: "Cene" },
  { href: "#pitanja", label: "Pitanja" },
] as const;

export const MARKETING_FOOTER_TAGLINE =
  "Sajt sa online zakazivanjem za salone koji rade po terminima.";

export const LEAD_FIELD_LIMITS = {
  name: 80,
  salon: 120,
  address: 200,
  phone: 30,
  message: 2000,
} as const;

export const MARKETING_HERO = {
  eyebrow: "Za salone koji rade po terminima",
  titleStart: "Sajt za Vaš salon na kome klijenti",
  titleMark: "sami zakazuju",
  lead: "Napravimo Vam sajt za 1–2 dana. Klijenti biraju uslugu i slobodan termin u bilo koje doba, a Vi sve potvrđujete i vodite sa telefona. Bez poziva i bez dopisivanja.",
  primaryCta: "Zatraži sajt",
  secondaryCta: "Pogledajte demo",
  assurances: ["Gotovo za 1–2 dana", "Bez ugovora", "Povraćaj novca 30 dana"],
} as const;

/** The messages shown next to the screenshots; same wording as the real ones. */
export const MARKETING_SAMPLE_REQUEST = {
  title: "Nova rezervacija — čeka potvrdu",
  rows: [
    ["Ime", "Jelena Marković"],
    ["Usluga", "Manikir gel lak + Pedikir"],
    ["Termin", "utorak, 22. decembar 11:30"],
    ["Zaposleni", "Mila"],
  ],
} as const;

export const MARKETING_INDUSTRIES_TITLE = "Za sve koji rade po terminima";

export const MARKETING_INDUSTRIES = [
  { id: "scissors", title: "Frizerski saloni" },
  { id: "sparkle", title: "Kozmetički saloni" },
  { id: "hand", title: "Saloni za nokte" },
  { id: "makeup", title: "Saloni za šminkanje" },
  { id: "drop", title: "Saloni za masažu" },
  { id: "spa", title: "Spa centri" },
] as const;

export type MarketingIndustryId = (typeof MARKETING_INDUSTRIES)[number]["id"];

export const MARKETING_COMPARE = {
  title: "Telefon zvoni dok radite. Ne mora.",
  beforeLabel: "Do sada",
  afterLabel: "Sa BezPoziva",
  rows: [
    {
      before: "Telefon zvoni dok Vam je klijent u stolici.",
      after: "Klijent sam vidi slobodne termine i zakaže, makar u ponoć iz kreveta.",
    },
    {
      before: "Poruke stižu na Instagram, Viber i SMS, pa ko se čega seti.",
      after: "Svi zahtevi su na jednom mestu. Jedan dodir i potvrđeno.",
    },
    {
      before: "Klijent ode kod onog ko se prvi javi.",
      after: "Vi radite na miru, a kalendar se puni.",
    },
  ],
} as const;

export const MARKETING_FEATURES_INTRO = {
  eyebrow: "Funkcije",
  title: "Sve što Vam treba za termine, na jednom mestu",
  lead: "Vaši klijenti dobijaju jednostavno zakazivanje, a Vi pregled nad svakim terminom.",
} as const;

export type MarketingFeatureId = "zakazivanje" | "zahtevi" | "raspored" | "statistika";

export const MARKETING_FEATURES: readonly {
  id: MarketingFeatureId;
  eyebrow: string;
  title: string;
  body: string;
  points: readonly string[];
}[] = [
  {
    id: "zakazivanje",
    eyebrow: "Za Vaše klijente",
    title: "Zakazivanje za manje od minut",
    body: "Klijent izabere uslugu, zaposlenog i termin sa svog telefona. Bez aplikacije, bez naloga i bez čekanja da se neko javi.",
    points: [
      "Nude se samo stvarno slobodni termini, pa nema sudara.",
      "Može više usluga odjednom: trajanje i cena se saberu.",
      "Klijent bira zaposlenog ili „Prvi slobodni“.",
    ],
  },
  {
    id: "zahtevi",
    eyebrow: "Za Vas",
    title: "Svaki zahtev stiže Vama, a Vi odlučujete",
    body: "Poruka stiže na telefon čim neko zakaže, otkaže ili zatraži drugi termin. Klijent dobija email tek kad Vi potvrdite.",
    points: [
      "Pre nego što potvrdite, termin možete da pomerite ili da mu promenite trajanje, u dva dodira.",
      "Klijent u emailu dobija link preko kog sam otkazuje ili traži novi termin.",
      "Obaveštenja stižu preko Telegrama, besplatne aplikacije koju Vam mi podesimo.",
    ],
  },
  {
    id: "raspored",
    eyebrow: "Za Vas",
    title: "Ceo dan pred Vama",
    body: "Svi termini su u jednom kalendaru, kao lista ili kao raspored po satima. Svaki zaposleni ima svoju boju i svoju kolonu.",
    points: [
      "Termin pomerate prevlačenjem, mišem ili prstom.",
      "Produžite ga ili skratite u koracima od 5 minuta.",
      "Označite ko se nije pojavio.",
    ],
  },
  {
    id: "statistika",
    eyebrow: "Za Vas",
    title: "Znate koliko ste zaradili",
    body: "Rezervacije i zarada za 7 dana, 30 dana ili bilo koji period. Vidite koja usluga se najviše traži i koliko klijenata stvarno dođe.",
    points: [
      "Brojke za ceo salon ili za svakog zaposlenog posebno.",
      "Svako veče na telefon stiže pregled dana: ko je došao, ko nije i koliko ste zaradili.",
    ],
  },
];

export const MARKETING_SAMPLE_REVIEW = {
  title: "Pregled dana — Studio LUNA",
  rows: [
    ["Završeno", "27"],
    ["Nisu došli", "2"],
    ["Čeka potvrdu", "3"],
    ["Zarada", "76.300 RSD"],
  ],
  footer: "Sutra: 9 potvrđenih, prvi u 10:00",
} as const;

export type MarketingExtraId =
  | "izgled"
  | "promocije"
  | "lojalnost"
  | "klijenti"
  | "o-nama"
  | "zaposleni"
  | "domen";

export const MARKETING_EXTRAS_TITLE = "I još ovo dobijate";

export const MARKETING_EXTRAS: readonly {
  id: MarketingExtraId;
  title: string;
  body: string;
}[] = [
  {
    id: "izgled",
    title: "Izgled koji je Vaš",
    body: "Boje, fontove i naslovnu sliku birate sami ili krenete od gotovog izgleda. Menjate kad hoćete, bez programera.",
  },
  {
    id: "promocije",
    title: "Promocije",
    body: "Slika, tekst i nova cena, po želji samo određenim danima. Promocija se sama ugasi kad istekne.",
  },
  {
    id: "lojalnost",
    title: "Program lojalnosti",
    body: "Klijenti skupljaju poene dolascima. Koliko poena treba i šta je nagrada, određujete Vi.",
  },
  {
    id: "klijenti",
    title: "Lista klijenata",
    body: "Svi klijenti na jednom mestu: koliko puta su došli, kada su bili poslednji put i ko dugo nije dolazio.",
  },
  {
    id: "o-nama",
    title: "Stranica „O nama“",
    body: "Galerija, tekst o salonu, tim sa fotografijama, radno vreme i telefon na jedan dodir.",
  },
  {
    id: "zaposleni",
    title: "Više zaposlenih",
    body: "Svako ima svoje radno vreme i usluge koje radi. Neradne dane salona unesete jednom i ti termini se ne nude.",
  },
  {
    id: "domen",
    title: "Vaš domen",
    body: "Sajt može da bude na Vašoj adresi, na primer mojsalon.rs.",
  },
];

export const MARKETING_STEPS = {
  eyebrow: "Kako do sajta",
  title: "Od poruke do gotovog sajta za 1–2 dana",
  lead: "Ne morate ništa da znate o sajtovima. Vi nam kažete šta radite, mi sve podesimo.",
  items: [
    {
      title: "Pošaljete nam podatke",
      body: "Usluge, cene, ko radi i kada. To je sve što nam treba.",
    },
    {
      title: "Mi napravimo sajt",
      body: "Za 1–2 dana sve je podešeno: usluge, zaposleni, izgled i obaveštenja na Vašem telefonu.",
    },
    {
      title: "Podelite link",
      body: "Stavite ga na Instagram i pošaljite klijentima. Oni zakazuju, Vi potvrđujete.",
    },
  ],
} as const;

export const MARKETING_DEMOS = [
  {
    title: "Frizerski salon",
    body: "Šišanje, brada, fen, boja. Kalendar, admin i zakazivanje kao za pravog klijenta.",
    href: HAIR_DEMO_URL,
    image: "/hero.jpg",
  },
  {
    title: "Kozmetički salon",
    body: "Nokti, lice, trepavice, depilacija. Isti sistem, drugi izgled i usluge.",
    href: BEAUTY_DEMO_URL,
    image: "/presets/hero-puder.jpg",
  },
] as const;

export const MARKETING_FAQ = [
  {
    q: "Treba li Vam tehničko znanje?",
    a: "Ne, mi Vam pomažemo u podešavanju sajta i posle sve jednostavno menjate kroz admin stranicu.",
  },
  {
    q: "Koliko brzo možete da krenete?",
    a: "Kad popunite zahtev za sajt, potrebno nam je obično 1–2 dana za izradu. Nije nalog koji sami otvarate za minut; setup je deo izrade.",
  },
  {
    q: "Kako klijenti zakazuju?",
    a: "Na Vašem sajtu izaberu uslugu, osobu i slobodan termin — bez aplikacije i bez naloga. Vi dobijete obaveštenje, oni email kad potvrdite.",
  },
  {
    q: "Možete li svoj domen?",
    a: "Da. Sajt može na npr. mojsalon.rs. Domen nije u pretplati; ako ga nemate, obično je oko 10 € godišnje.",
  },
  {
    q: "Šta ako želite da odustanete?",
    a: "Nema ugovora na godinu dana obaveze. Ne produžite pretplatu — zakazivanje se pauzira. Podatke o klijentima i terminima možete da dobijete na zahtev.",
  },
  {
    q: "Šta ako Vam ne odgovara posle uplate?",
    a: "Nudimo pun povraćaj novca u prvih 30 dana ukoliko niste zadovoljni.",
  },
] as const;
