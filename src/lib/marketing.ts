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
  // Locally bezpoziva.localhost:3000 opens the marketing site next to the
  // salons, which keep their own <slug>.localhost hosts.
  if (
    process.env.NODE_ENV !== "production" &&
    hostname === "bezpoziva.localhost"
  ) {
    return true;
  }
  return process.env.MARKETING_HOST?.trim() === "1";
};
export const MARKETING_CONTACT_URL = `${MARKETING_SITE_URL.replace(/\/$/, "")}/kontakt`;

/**
 * The share image served by app/opengraph-image.tsx. A page that sets its own
 * openGraph or twitter object replaces the inherited one whole, image
 * included, so the marketing pages list it again.
 */
export const MARKETING_SHARE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "BezPoziva: sajt za salon sa online zakazivanjem",
};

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

/**
 * Title and description that search engines and AI tools read. They name the
 * product the way people ask for it: an app or software for booking.
 */
export const MARKETING_META_TITLE =
  "BezPoziva | Aplikacija i softver za zakazivanje termina za salone";

export const MARKETING_META_DESCRIPTION =
  "Aplikacija i softver za online zakazivanje termina za frizerske, kozmetičke i druge salone. Sajt je gotov za 24h: klijenti sami biraju uslugu i slobodan termin, a Vi potvrđujete sa telefona.";

export const LEAD_FIELD_LIMITS = {
  name: 80,
  salon: 120,
  address: 200,
  phone: 30,
  message: 2000,
} as const;

/** Names of the clicks reported to analytics; they appear as written in the dashboard. */
export const MARKETING_CTA_EVENT = "Zatraži sajt";

export const MARKETING_QUICK_CONTACT = {
  title: "Brže Vam je porukom ili pozivom?",
  event: "Brzi kontakt",
} as const;

export const MARKETING_HERO = {
  eyebrow: "Za salone koji rade po terminima",
  title: "Sajt za Vaš salon na kome klijenti sami zakazuju",
  lead: "Napravimo Vam sajt za 24h. Klijenti biraju uslugu i slobodan termin u bilo koje doba, a Vi sve potvrđujete i vodite sa telefona. Bez poziva i bez dopisivanja.",
  primaryCta: "Zatraži sajt",
  secondaryCta: "Pogledajte demo",
  assurances: ["Gotovo za 24h", "30 dana besplatno"],
} as const;

/** The messages shown next to the screenshots; same wording as the real ones. */
export const MARKETING_SAMPLE_REQUEST = {
  title: "Nova rezervacija — čeka potvrdu",
  rows: [
    ["Ime", "Jelena Marković"],
    ["Usluga", "Manikir gel lak + Pedikir"],
    ["Termin", "sreda, 6. januar 11:30"],
    ["Zaposleni", "Mila"],
  ],
} as const;

export const MARKETING_FLOW = {
  label:
    "Primer jednog zakazivanja: klijent izabere uslugu i termin, Vama stigne poruka, potvrdite jednim dodirom i klijent dobije email.",
  steps: ["Klijent zakaže", "Vama stiže poruka", "Vi potvrdite", "Klijent dobija email"],
  salon: "Studio LUNA",
  /** Whose phone the scene shows. */
  phones: { client: "Telefon klijenta", owner: "Vaš telefon" },
  /** The bot's chat; buttons and titles as in lib/telegram-actions.ts. */
  chat: {
    name: "BezPoziva",
    status: "bot",
    day: "Danas",
    /** A request from the day before, already answered. */
    earlier: {
      day: "Juče",
      rows: [
        ["Ime", "Ana Petrović"],
        ["Usluga", "Manikir gel lak"],
        ["Termin", "petak, 8. januar 16:00"],
      ],
    },
    confirm: "✅ Potvrdi",
    cancel: "✖️ Otkaži",
    confirmed: "✅ Potvrđeno",
    input: "Poruka",
  },
  /** The email the client gets once the salon confirms. */
  done: {
    when: "sada",
    subject: "Studio LUNA: termin je potvrđen",
    title: "Termin je potvrđen",
    rows: [
      ["Ime", "Jelena Marković"],
      ["Usluga", "Manikir gel lak + Pedikir"],
      ["Termin", "sreda, 6. januar 11:30"],
      ["Zaposleni", "Mila"],
    ],
    salonRows: [
      ["Adresa", "Kralja Petra 12"],
      ["Telefon salona", "+381 62 345 6789"],
    ],
    manage: "Otkaži ili zatraži promenu termina:",
    manageLink: "mojsalon.rs/termin/k3Jd9…",
  },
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

export type MarketingFeatureId = "raspored" | "statistika";

export type MarketingFeature = {
  id: MarketingFeatureId;
  title: string;
  body: string;
  points: readonly string[];
  /** Set apart under the points, with a lock: who sees the data. */
  promise?: { title: string; body: string };
};

/** The large blocks. Each stands under the group of cards in the same place. */
export const MARKETING_FEATURES: readonly MarketingFeature[] = [
  {
    id: "raspored",
    title: "Ceo dan pred Vama",
    body: "Svi termini su u jednom kalendaru, kao lista ili kao raspored po satima. Svaki zaposleni ima svoju boju i svoju kolonu.",
    points: [
      "Termin pomerate prevlačenjem, mišem ili prstom.",
      "Produžite ga ili skratite u koracima od 5 minuta.",
      "Označite ko nije došao.",
    ],
  },
  {
    id: "statistika",
    title: "Znate koliko ste zaradili",
    body: "Rezervacije i zarada za 7 dana, 30 dana ili bilo koji period. Vidite koja usluga se najviše traži i koliko klijenata stvarno dođe.",
    points: [
      "Brojke za ceo salon ili za svakog zaposlenog posebno.",
      "Posle svakog radnog dana na Telegram stiže pregled: koliko je klijenata došlo, koliko nije i koliko ste zaradili.",
    ],
    promise: {
      title: "Vaše brojke su samo Vaše.",
      body: "Statistika je zaključana Vašom lozinkom i zaposleni je ne vide. Podatke Vašeg salona ne prodajemo i ne dajemo drugim salonima ni oglašivačima.",
    },
  },
];

export type MarketingExtraId =
  | "klijent-menja"
  | "podsetnik-ocena"
  | "lojalnost"
  | "bez-rupa"
  | "rucni-upis"
  | "odmor"
  | "zaposleni"
  | "klijenti"
  | "obavestenja"
  | "izgled"
  | "promocije"
  | "o-nama"
  | "domen";

export type MarketingExtraGroup = {
  title: string;
  lead: string;
  items: readonly { id: MarketingExtraId; title: string; body: string }[];
};

/** The small cards, in the order of the page. */
export const MARKETING_EXTRA_GROUPS: readonly MarketingExtraGroup[] = [
  {
    title: "Klijent sve završi sam",
    lead: "Bez aplikacije i bez naloga. Bira jednu ili više usluga, zaposlenog ili „Prvi slobodni“, a nude mu se samo stvarno slobodni termini.",
    items: [
      {
        id: "klijent-menja",
        title: "Klijent sam menja termin",
        body: "U emailu ima link preko kog otkaže ili zatraži drugo vreme. Novo vreme važi tek kad ga Vi potvrdite.",
      },
      {
        id: "podsetnik-ocena",
        title: "Podsetnik i ocena",
        body: "Podsetnik stiže emailom, 24h ili 2h pre termina. Posle termina, ako želite, stiže i molba za ocenu, a posle ocene i dugme ka Vašem Google profilu.",
      },
      {
        id: "lojalnost",
        title: "Program lojalnosti",
        body: "Klijenti skupljaju pečate prema tome koliko potroše, a broj pečata im stiže u emailu. Koliko pečata treba i šta je nagrada, određujete Vi.",
      },
    ],
  },
  {
    title: "Vama je dan pod kontrolom",
    lead: "Poruka stiže na Telegram čim neko zakaže, otkaže ili zatraži drugo vreme. Potvrdite jednim dodirom, a termin pre toga možete i da pomerite.",
    items: [
      {
        id: "obavestenja",
        title: "Obaveštenja",
        body: "Sve što se desi na sajtu upisano je redom: ko je zakazao, otkazao, pomerio ili ostavio ocenu. Sami birate šta Vam stiže i na Telegram.",
      },
      {
        id: "bez-rupa",
        title: "Dan bez rupa",
        body: "Uključite pravilo „Bez rupa“ i sajt prvo nudi termine tik uz već zakazane, da u danu ostane što manje kratkih rupa.",
      },
      {
        id: "rucni-upis",
        title: "Neko ipak pozove?",
        body: "Upišete ga sami za nekoliko sekundi. To vreme se odmah zauzme i na sajtu.",
      },
      {
        id: "odmor",
        title: "Odmor i neradni dani",
        body: "Upišete odmor za jednog zaposlenog ili neradne dane za ceo salon, i ti termini se klijentima više ne nude.",
      },
      {
        id: "zaposleni",
        title: "Stranica za svakog zaposlenog",
        body: "Svako ima svoje usluge i radno vreme, a preko ličnog linka vidi svoj raspored na telefonu, bez lozinke.",
      },
      {
        id: "klijenti",
        title: "Lista klijenata",
        body: "Svi klijenti na jednom mestu: koliko puta su došli, kada su bili poslednji put i Vaša beleška o svakom.",
      },
    ],
  },
  {
    title: "Sajt koji liči na Vaš salon",
    lead: "Sve menjate sami, sa telefona ili računara, kad god hoćete.",
    items: [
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
        id: "o-nama",
        title: "Stranica „O nama“",
        body: "Galerija, tekst o salonu, tim sa fotografijama, radno vreme i telefon na jedan dodir.",
      },
      {
        id: "domen",
        title: "Vaš domen",
        body: "Sajt može da bude na Vašoj adresi, na primer mojsalon.rs.",
      },
    ],
  },
];

export const MARKETING_STEPS = {
  eyebrow: "Kako do sajta",
  title: "Od poruke do gotovog sajta za 24h",
  lead: "Ne morate ništa da znate o sajtovima. Vi nam kažete šta radite, mi sve podesimo.",
  items: [
    {
      title: "Pošaljete nam podatke",
      body: "Usluge, cene, ko radi i kada. To je sve što nam treba.",
    },
    {
      title: "Mi napravimo sajt",
      body: "Za 24h sve je podešeno: usluge, zaposleni, izgled i obaveštenja na Vašem telefonu.",
    },
    {
      title: "Podelite link",
      body: "Stavite ga na Instagram i pošaljite klijentima. Oni zakazuju, Vi potvrđujete.",
    },
  ],
} as const;

export const MARKETING_DEMO_INTRO = {
  eyebrow: "Demo",
  title: "Probajte sami, odmah",
  lead: "Zakažite termin kao klijent, pa uđite u admin i potvrdite ga. Admin se otvara bez lozinke.",
  event: "Demo otvoren",
  clientCta: "Otvori kao klijent",
  adminCta: "Otvori admin",
} as const;

export const MARKETING_DEMOS = [
  {
    title: "Frizerski salon",
    body: "Šišanje, brada, fen i boja.",
    href: HAIR_DEMO_URL,
    image: "/hero.jpg",
  },
  {
    title: "Kozmetički salon",
    body: "Nokti, lice, trepavice i depilacija.",
    href: BEAUTY_DEMO_URL,
    image: "/presets/hero-puder.jpg",
  },
] as const;

export const MARKETING_PRICING = {
  eyebrow: "Cene",
  title: "Jedna cena, sve uključeno",
  lead: "Nema paketa ni doplata po zaposlenom ili po terminu. Plaćate mesečno ili godinu unapred.",
  monthlyLabel: "Mesečno",
  yearlyLabel: "Godišnje",
  includedTitle: "Šta dobijate",
  included: [
    {
      title: "Gotov sajt sa zakazivanjem",
      body: "Mi unesemo usluge, cene, zaposlene i izgled.",
    },
    {
      title: "Admin na telefonu i računaru",
      body: "Termine, cene i promocije menjate sami.",
    },
    {
      title: "Sve funkcije",
      body: "Promocije, lojalnost, statistika i lista klijenata.",
    },
    {
      title: "Obaveštenja",
      body: "Poruka Vama na telefon, email klijentu kad potvrdite i podsetnik pred termin.",
    },
    {
      title: "Hosting i čuvanje podataka",
      body: "Sajt je online 24/7, a termini i klijenti su sačuvani.",
    },
    {
      title: "Održavanje i podrška",
      body: "Brinemo da sajt radi i tu smo kad zapne.",
    },
  ],
  setupFree: "Izrada sajta je besplatna.",
  trialTitle: "Prvih 30 dana besplatno.",
  trialBody: "Bez kartice i bez obaveze, plaćate tek ako nastavite.",
  trial: "Ako posle 30 dana ne nastavite, sajt se pauzira i ništa ne dugujete.",
} as const;

export const MARKETING_FAQ_TITLE = "Česta pitanja";
export const MARKETING_FAQ_LEAD = "Niste našli odgovor? Pišite nam, javljamo se u najkraćem roku.";

export const MARKETING_FAQ = [
  {
    q: "Treba li mi tehničko znanje?",
    a: "Ne. Mi podesimo sajt, a Vi posle sve menjate kroz admin, sa telefona ili računara. Ako umete da koristite Instagram, umećete i ovo.",
  },
  {
    q: "Koliko brzo mogu da krenem?",
    a: "Sajt je gotov za 24h od trenutka kad nam pošaljete usluge, cene i radno vreme.",
  },
  {
    q: "Kako klijenti zakazuju?",
    a: "Otvore Vaš sajt, izaberu uslugu, zaposlenog i slobodan termin i ostave ime, telefon i email. Bez aplikacije i bez naloga. Vama stiže poruka, a njima email kad potvrdite.",
  },
  {
    q: "Da li mi treba Telegram?",
    a: "Preporučujemo ga, jer Vam preko njega stiže poruka čim neko zakaže. To je besplatna aplikacija za poruke, kao Viber, a mi Vam je podesimo. Svi zahtevi su uvek i u adminu.",
  },
  {
    q: "Može li klijent sam da otkaže?",
    a: "Može. U emailu sa potvrdom dobija link preko kog otkazuje ili traži drugi termin. Vama odmah stiže poruka, a novi termin važi tek kad ga Vi potvrdite.",
  },
  {
    q: "Već imam Instagram, šta će mi sajt?",
    a: "Instagram ostaje, tamo Vas klijenti nalaze. Link ka sajtu stavite u opis profila, pa umesto da Vam pišu u poruke, sami izaberu termin. Vi samo potvrdite.",
  },
  {
    q: "Da li klijenti dobijaju podsetnik pred termin?",
    a: "Da, emailom, 24h ili 2h pre termina, kako izaberete u podešavanjima. U podsetniku je i link za otkazivanje, pa Vam se termin oslobodi na vreme umesto da klijent samo ne dođe. Podsetnik možete i da isključite.",
  },
  {
    q: "Mogu li da koristim svoj domen?",
    a: "Da. Sajt može da bude na adresi kao što je mojsalon.rs. Domen nije u ceni; ako ga nemate, obično košta oko 10 € godišnje.",
  },
  {
    q: "Šta ako želim da odustanem?",
    a: "Ako ne produžite pretplatu, zakazivanje se pauzira. Podatke o klijentima i terminima dobijate na zahtev.",
  },
  {
    q: "Kako radi besplatni period?",
    a: "Prvih 30 dana od kad je sajt gotov koristite ga besplatno, sa svim funkcijama. Ne tražimo karticu ni uplatu unapred. Ako Vam se sviđa, nastavljate za 30 € mesečno ili 300 € godišnje. Ako ne, sajt se pauzira i ništa ne dugujete.",
  },
] as const;

export const MARKETING_FINAL_CTA = {
  title: "Spremni da Vaši klijenti zakazuju sami?",
  lead: "Javite se, sajt je gotov za 24h. Prvih 30 dana je besplatno, bez kartice i bez obaveze.",
} as const;


export const MARKETING_CONTACT = {
  eyebrow: "Kontakt",
  title: "Zatražite sajt za Vaš salon",
  lead: "Ostavite ime i telefon, a mi Vam se javljamo da se dogovorimo. Upit Vas ni na šta ne obavezuje.",
  stepsTitle: "Šta se dešava posle",
  steps: [
    "Javljamo Vam se telefonom ili porukom u najkraćem roku.",
    "Pošaljete nam usluge, cene i radno vreme.",
    "Za 24h sajt je gotov i možete da podelite link.",
    "Prvih 30 dana koristite ga besplatno, a onda odlučite da li nastavljate.",
  ],
  sent: "Stiglo je. Javljamo se uskoro.",
  sentLead: "Javljamo Vam se telefonom ili porukom u najkraćem roku. U međuvremenu možete da isprobate demo.",
} as const;
