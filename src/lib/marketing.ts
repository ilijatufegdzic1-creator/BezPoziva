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

export const MARKETING_YOUTUBE_ID = "";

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

export const MARKETING_HOW: {
  q: string;
  a: string;
  points?: { text: string; wide?: boolean }[];
}[] = [
  {
    q: "Kako radi?",
    a: "Prosto, skida Vam ceo posao oko zakazivanja sa glave. I Vama, gazdi, i pre svega Vašim klijentima. Nema više dopisivanja na tri aplikacije, „javiću se kad stignem“ i propuštenih poziva dok radite.",
  },
  {
    q: "Dobro, a zašto bi mi to trebalo?",
    a: "Zato što klijenti danas hoće sve zdravo za gotovo. Ne žele da zovu, da čekaju odgovor na Instagramu ili da pogađaju kad ste slobodni. Hoće da vide slobodan termin i da ga rezervišu u par klikova, makar u ponoć iz kreveta. Ko im to pruži, kod njega i dolaze.",
  },
  {
    q: "Znam, ali kako to da izvedem?",
    a: "Tu uskačemo mi. Ne morate ništa da znate o sajtovima. Pošaljete nam usluge, cene i ko kad radi, a mi za 1–2 dana napravimo sajt i sve podesimo. Vi samo podelite link klijentima.",
  },
  {
    q: "Zašto baš kod nas?",
    a: "Zato što ovo nije šablon sajt sa formom „ostavite broj, javićemo se“. Dobijate pravi sistem za termine:",
    points: [
      {
        text: "Klijent vidi samo stvarno slobodne termine, po zaposlenom i trajanju usluge, pa nema sudara.",
      },
      {
        text: "Poruka Vam stiže na telefon čim neko pošalje zahtev, a klijentu email kad potvrdite.",
      },
      {
        text: "Statistika na dlanu: rezervacije i zarada po danima, za poslednjih 7 dana, za bilo koji period ili za jedan dan. Vidite koja usluga se najviše traži, koliko zarađuje svaki zaposleni i koliko klijenata stvarno dođe. Više ne gađate napamet, već znate šta radi, a šta ne.",
        wide: true,
      },
      {
        text: "Uveče Vam stigne pregled dana: ko je došao, ko nije i koliko ste zaradili.",
      },
      {
        text: "Promocije, boje, fontove i slike menjate sami, kad god poželite, bez programera.",
      },
      {
        text: "Klijentima ne trebaju aplikacija ni nalog, sve radi sa svakog telefona.",
      },
      {
        text: "Nema ugovora, a u prvih 30 dana, ukoliko niste zadovoljni, Vam vraćamo novac.",
      },
    ],
  },
  {
    q: "A kome sve pravite sajtove?",
    a: "Svakome ko radi po terminima. Frizerima, kozmetičarima, salonima za nokte, šminku, masažu i spa centrima. Usluge i izgled podesimo baš po Vašem salonu. Ne vidite svoju delatnost? Javite se, verovatno može i za Vas.",
  },
];

export type MarketingFeatureLayout = "phone" | "admin" | "look" | "review";

export type MarketingFeatureImage = {
  src: string;
  alt: string;
};

export const MARKETING_FEATURES: {
  title: string;
  layout: MarketingFeatureLayout;
  images: MarketingFeatureImage[];
  body?: string;
  items?: { title: string; body: string }[];
}[] = [
  {
    title: "Sve preko telefona",
    layout: "phone",
    images: [
      {
        src: "/site/features/sve-sa-telefona.png",
        alt: "Zakazivanje usluge sa telefona, Studio LUNA",
      },
      {
        src: "/telegram-notice.png",
        alt: "Telegram obaveštenje o novoj rezervaciji",
      },
    ],
    items: [
      {
        title: "Zakazivanje 24/7",
        body: "Usluga, zaposleni i termin sa telefona. Bez poziva i čekanja na liniji.",
      },
      {
        title: "Poruka na telefon",
        body: "Telegram obaveštenje čim stigne rezervacija, otkaz ili pomeranje.",
      },
      {
        title: "Vi potvrđujete",
        body: "Zahtev stigne u admin. Potvrdite — klijent dobije email. Nema iznenađenja u kalendaru.",
      },
    ],
  },
  {
    title: "Sve sa admin stranice",
    layout: "admin",
    images: [
      {
        src: "/site/features/admin-kalendar.png",
        alt: "Kalendar rezervisanih termina u adminu",
      },
      {
        src: "/site/features/admin-usluge.png",
        alt: "Zaposleni, tipovi i usluge u adminu",
      },
      {
        src: "/site/features/promocija.png",
        alt: "Jesenja akcija na sajtu salona",
      },
      {
        src: "/site/features/admin-pending.png",
        alt: "Rezervacije koje čekaju potvrdu u adminu",
      },
    ],
    items: [
      {
        title: "Upravljanje iz admina",
        body: "Usluge, zaposleni, smene i slobodni dani se podešavaju u adminu. Klijent može da spoji usluge, termini se nude samo kad neko radi.",
      },
      {
        title: "Klijenti na jednom mestu",
        body: "Lista iz rezervacija, pretraga, poslednji dolazak.",
      },
      {
        title: "Promocije",
        body: "Slika, tekst i nova cena. Vidi se odmah, nestaje kad istekne.",
      },
    ],
  },
  {
    title: "Izgled koji je Vaš",
    layout: "look",
    images: [
      {
        src: "/site/features/izgled-krem.png",
        alt: "Isti sajt u krem izgledu",
      },
      {
        src: "/site/features/izgled-admin.png",
        alt: "Podešavanje boja, fontova i početne slike",
      },
      {
        src: "/site/features/izgled-magenta.png",
        alt: "Isti sajt u tamnom puder izgledu",
      },
      {
        src: "/site/features/izgled-lavender.png",
        alt: "Isti sajt u svetlo ljubičastom izgledu",
      },
    ],
    body: "Boje, fontovi, fotka i naziv. Menjate kad hoćete, bez programera.",
  },
  {
    title: "Statistika i pregled dana",
    layout: "review",
    images: [
      {
        src: "/site/features/statistika.png",
        alt: "Statistika rezervacija i zarade u adminu",
      },
      {
        src: "/site/features/pregled-dana.png",
        alt: "Večernji pregled dana na Telegramu",
      },
    ],
    body: "Zarada i rezervacije po danima, najčešća usluga i ko nije došao, sve na jednom ekranu. A uveče pregled dana stiže pravo na telefon.",
  },
];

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
