import {
  BEAUTY_DEMO_URL,
  BRAND_NAME,
  HAIR_DEMO_URL,
  isMarketingHost,
  MARKETING_CONTACT_URL,
  MARKETING_EXTRA_GROUPS,
  MARKETING_FAQ,
  MARKETING_FEATURES,
  MARKETING_INDUSTRIES,
  MARKETING_PRICING,
  MARKETING_SITE_URL,
} from "@/lib/marketing";
import { OFFER_DOMAIN_NOTE, OFFER_MONTHLY_PRICE, OFFER_YEARLY_PRICE } from "@/lib/offer";

/**
 * /llms.txt (llmstxt.org): a plain summary of BezPoziva for AI tools. Built
 * from the same texts as the marketing page so the two never disagree. Only
 * bezpoziva.rs serves it; a salon's own domain is about that salon.
 */
const llmsText = () => {
  const home = MARKETING_SITE_URL.replace(/\/$/, "");
  const industries = MARKETING_INDUSTRIES.map((item) => item.title.toLowerCase()).join(", ");

  return [
    `# ${BRAND_NAME}`,
    "",
    `> ${BRAND_NAME} je aplikacija i softver za online zakazivanje termina za salone u Srbiji. Salon za 24h dobija gotov sajt na kome klijenti sami biraju uslugu, zaposlenog i slobodan termin, a vlasnik termine potvrđuje sa telefona.`,
    "",
    `Za koga: ${industries} i svi drugi koji rade po terminima. Klijent zakazuje bez aplikacije i bez naloga, a salon termine vodi iz admina na telefonu ili računaru. Obaveštenja o novim rezervacijama stižu salonu preko Telegrama, a klijent dobija email kad salon potvrdi termin i podsetnik 24h ili 2h pre termina.`,
    "",
    "## Funkcije",
    "",
    ...MARKETING_FEATURES.map(
      ({ title, body, points, promise }) =>
        `- ${title}: ${[body, ...points, promise?.title, promise?.body].filter(Boolean).join(" ")}`,
    ),
    ...MARKETING_EXTRA_GROUPS.flatMap((group) => [
      `- ${group.title}: ${group.lead}`,
      ...group.items.map((extra) => `- ${extra.title}: ${extra.body}`),
    ]),
    "",
    "## Cena",
    "",
    `- Mesečno: ${OFFER_MONTHLY_PRICE}.`,
    `- Godišnje: ${OFFER_YEARLY_PRICE}.`,
    `- ${MARKETING_PRICING.setupFree}`,
    `- ${MARKETING_PRICING.trialTitle} ${MARKETING_PRICING.trialBody} ${MARKETING_PRICING.trial}`,
    `- ${MARKETING_PRICING.lead}`,
    `- Uključeno: ${MARKETING_PRICING.included.map((item) => item.title.toLowerCase()).join(", ")}.`,
    `- ${OFFER_DOMAIN_NOTE}`,
    "",
    "## Česta pitanja",
    "",
    ...MARKETING_FAQ.map((item) => `- ${item.q} ${item.a}`),
    "",
    "## Linkovi",
    "",
    `- [Početna](${home}/): funkcije, demo, cene i česta pitanja`,
    `- [Kontakt](${MARKETING_CONTACT_URL}): zahtev za sajt salona`,
    `- [Demo frizerskog salona](${HAIR_DEMO_URL}): zakazivanje kao klijent i admin`,
    `- [Demo kozmetičkog salona](${BEAUTY_DEMO_URL}): zakazivanje kao klijent i admin`,
    "",
  ].join("\n");
};

export function GET(request: Request) {
  if (!isMarketingHost(request.headers.get("host") ?? "")) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(llmsText(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
