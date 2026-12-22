import { BRAND_NAME } from "@/lib/marketing";

/** The same address on every site we serve. */
export const PRIVACY_PATH = "/politika-privatnosti";
export const PRIVACY_TITLE = "Politika privatnosti";

/** Change it together with the text below. */
export const PRIVACY_UPDATED = "22. decembar 2026.";

/** How long a salon keeps a client after their last appointment. */
export const KEEP_CLIENT_MONTHS = 12;

export type PolicySection = {
  title: string;
  paragraphs?: string[];
  items?: string[];
};

export type PolicyContact = {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
};

const joinContact = (contact: PolicyContact) =>
  [
    contact.address?.trim() ? `adresa: ${contact.address.trim()}` : "",
    contact.phone?.trim() ? `telefon: ${contact.phone.trim()}` : "",
    contact.email?.trim() ? `email: ${contact.email.trim()}` : "",
  ]
    .filter(Boolean)
    .join(", ");

const HOSTING_ITEMS = [
  "Supabase: baza podataka, na serverima u Frankfurtu (Nemačka)",
  "Vercel: rad sajta i merenje brzine učitavanja",
];

const TRANSFER =
  "Neke od ovih firmi imaju sedište van Srbije, pa podaci mogu da se obrađuju i u drugim zemljama. Podatke ne prodajemo i ne dajemo nikome za reklame.";

const rightsSection = (how: string): PolicySection => ({
  title: "Vaša prava",
  paragraphs: [
    "Možete da tražite uvid u svoje podatke, kopiju, ispravku, brisanje ili ograničenje obrade, prenos podataka, i da uložite prigovor na obradu.",
    `${how} Odgovor dobijate najkasnije za 30 dana i ne plaća se.`,
    "Ako smatrate da se podaci ne koriste kako treba, možete da podnesete pritužbu Povereniku za informacije od javnog značaja i zaštitu podataka o ličnosti (poverenik.rs).",
  ],
});

const VISITS =
  "Posete brojimo bez kolačića. Iz adrese uređaja na internetu (IP) i vrste pregledača pravi se oznaka koja važi samo jedan dan i iz koje se ne vidi ko ste. Oznake brišemo posle godinu dana.";

const ABUSE =
  "Da bismo sprečili zloupotrebu formi, IP adresu pamtimo najduže dva dana.";

/** A client salon's own page: the salon decides, we only run the site. */
export const salonPolicy = (contact: PolicyContact): PolicySection[] => {
  const name = contact.name.trim() || "Salon";
  const reach = joinContact(contact);
  return [
    {
      title: "Ko čuva Vaše podatke",
      paragraphs: [
        `Podatke koje ostavite na ovom sajtu prikuplja i koristi ${name}${reach ? ` (${reach})` : ""}.`,
        `Sajt i zakazivanje za salon održava ${BRAND_NAME}, koji podatke obrađuje samo za potrebe salona.`,
      ],
    },
    {
      title: "Koje podatke i zašto",
      items: [
        "Ime, telefon i email: da bi salon primio i potvrdio termin, javio Vam promenu i poslao podsetnik. Bez njih zakazivanje preko sajta nije moguće.",
        "Usluga, vreme i zaposleni koje izaberete, i napomena ako je upišete. Molimo Vas da u napomenu ne pišete podatke o zdravlju.",
        "Istorija termina, beleška salona i pečati lojalnosti, ako ih salon koristi: da bi salon vodio evidenciju o dolascima.",
        "Ocena i komentar, ako ih ostavite posle termina.",
      ],
      paragraphs: [
        "Podaci za zakazivanje su potrebni da bi se termin dogovorio i održao. Istorija, beleške, molba za ocenu i zaštita od zloupotrebe zasnivaju se na opravdanom interesu salona da uredno vodi posao; na to možete da uložite prigovor.",
        "Ako salon uključi to pravilo, posle više nedolazaka online zakazivanje se za taj broj telefona automatski pauzira. Salon to na Vaš zahtev može da poništi.",
      ],
    },
    {
      title: "Ko još ima pristup",
      paragraphs: ["Podatke vide salon i njegovi zaposleni, i firme bez kojih sajt ne radi:"],
      items: [
        ...HOSTING_ITEMS,
        "Resend: slanje emailova o terminu",
        "Telegram: poruka salonu o novom terminu, ako je salon koristi",
      ],
    },
    { title: "Podaci van Srbije", paragraphs: [TRANSFER] },
    {
      title: "Koliko dugo",
      paragraphs: [
        `Podatke o Vama čuvamo ${KEEP_CLIENT_MONTHS} meseci od poslednjeg termina, a onda ih brišemo. Ostaje samo podatak da je termin postojao, bez imena i kontakta. Na Vaš zahtev brišemo ih i ranije.`,
        "Obaveštenja u adminu salona brišu se posle 90 dana. Poruke koje su već stigle salonu na Telegram ili email salon briše sam.",
        ABUSE,
      ],
    },
    {
      title: "Kolačići i pamćenje na uređaju",
      paragraphs: [
        `Ne koristimo kolačiće za praćenje ni za reklame. ${VISITS}`,
        "Posle zakazivanja Vaš pregledač pamti ime, telefon i email da ih ne biste kucali ponovo. To stoji samo na Vašem uređaju, a brišete ga dugmetom „Obriši ih“ u formi za zakazivanje.",
        "Kolačići za prijavu postoje samo za vlasnika i zaposlene.",
      ],
    },
    rightsSection(
      reach
        ? `Javite se salonu (${reach}).`
        : "Javite se salonu lično ili telefonom.",
    ),
  ];
};

/** Our two demo sites: nobody's real salon, and nothing real is kept. */
export const demoPolicy = (contact: PolicyContact): PolicySection[] => [
  {
    title: "Ovo je demo",
    paragraphs: [
      `Salon na ovom sajtu ne postoji. Sajt je primer koji vodi ${BRAND_NAME}, i za njega odgovaramo mi.`,
    ],
  },
  {
    title: "Šta se dešava sa podacima koje upišete",
    items: [
      "Telefon i email ne čuvamo: umesto njih se upisuje izmišljen primer, i nijedna poruka se ne šalje.",
      "Ime, napomena i izabrani termin ostaju u demo adminu, koji može da otvori svako. Brišu se tokom noći, a iz kopija koje posetioci menjaju najkasnije za dva dana. Zato slobodno upišite izmišljeno ime.",
    ],
    paragraphs: [
      "Ovo radimo da biste mogli da isprobate zakazivanje, što je naš opravdani interes.",
    ],
  },
  {
    title: "Ko još ima pristup",
    items: HOSTING_ITEMS,
    paragraphs: [TRANSFER],
  },
  {
    title: "Kolačići i pamćenje na uređaju",
    paragraphs: [
      `Ne koristimo kolačiće za praćenje ni za reklame. ${VISITS} ${ABUSE}`,
      "Kad uđete u demo admin, kolačić pamti da ste ušli i koja je kopija Vaša, da biste mogli da je menjate. Bez njega demo ne radi.",
      "Posle zakazivanja Vaš pregledač pamti ono što ste upisali da ne biste kucali ponovo. To stoji samo na Vašem uređaju, a brišete ga u podešavanjima pregledača.",
    ],
  },
  rightsSection(bezPozivaReach(contact)),
];

/** bezpoziva.rs: the enquiry form and the visits. */
export const marketingPolicy = (contact: PolicyContact): PolicySection[] => [
  {
    title: "Ko čuva Vaše podatke",
    paragraphs: [
      `Podatke koje ostavite na ovom sajtu prikuplja i koristi ${BRAND_NAME}.`,
      "Sajtovi salona koje pravimo imaju svoju politiku privatnosti, na dnu svog sajta.",
    ],
  },
  {
    title: "Koje podatke i zašto",
    items: [
      "Ime, naziv salona i telefon iz kontakt forme: da bismo Vam se javili i dogovorili sajt. Bez njih ne možemo da odgovorimo na upit.",
      "Grad ili adresa i poruka, ako ih upišete.",
    ],
    paragraphs: [
      "Koristimo ih zato što ste nam se javili da se dogovorimo, i ni za šta drugo.",
    ],
  },
  {
    title: "Ko još ima pristup",
    paragraphs: ["Upit vidimo mi i firme preko kojih sajt radi:"],
    items: [...HOSTING_ITEMS, "Resend i Telegram: upit nam stiže kao poruka"],
  },
  { title: "Podaci van Srbije", paragraphs: [TRANSFER] },
  {
    title: "Koliko dugo",
    paragraphs: [
      "Upit čuvamo dok traje dogovor i dok sarađujemo, a na Vaš zahtev ga brišemo i ranije.",
      ABUSE,
    ],
  },
  {
    title: "Kolačići",
    paragraphs: [
      "Ne koristimo kolačiće za praćenje ni za reklame. Posete i klikove brojimo zbirno, alatom Vercel Analytics, bez kolačića.",
    ],
  },
  rightsSection(bezPozivaReach(contact)),
];

function bezPozivaReach(contact: PolicyContact) {
  const reach = joinContact(contact);
  return reach
    ? `Javite nam se (${reach}) ili preko strane Kontakt na bezpoziva.rs.`
    : "Javite nam se preko strane Kontakt na bezpoziva.rs.";
}
