import type { SiteAdminData } from "@/app/admin/actions/site";
import {
  type Currency,
  type PromoDeal,
  type Service,
  addCalendarDays,
  discountLabel,
  formatPrice,
  formatPromoWeekdaysInstrumental,
  normalizeDateKey,
  parsePrice,
  sumPriceAmounts,
} from "@/lib/booking";

export type PromoAppearance = Pick<
  SiteAdminData["appearance"],
  | "promoUrl"
  | "promoText"
  | "promoDeals"
  | "promoExpiresOn"
  | "hasPromo"
  | "promoPaused"
>;

/** The promotion as it is stored: what clients get. */
export type SavedPromo = {
  imageUrl: string | null;
  text: string;
  deals: PromoDeal[];
  /** Date key, or "" when the promotion has no end. */
  expiresOn: string;
  hasContent: boolean;
  /** Switched off by the owner: saved, but clients do not see it. */
  paused: boolean;
};

export const savedPromoFrom = (
  appearance?: PromoAppearance | null,
): SavedPromo => ({
  imageUrl: appearance?.promoUrl ?? null,
  text: appearance?.promoText ?? "",
  deals: (appearance?.promoDeals ?? []).map((deal) => ({
    serviceId: deal.serviceId,
    price: deal.price,
    weekdays: deal.weekdays ?? [],
  })),
  expiresOn: appearance?.promoExpiresOn ?? "",
  hasContent: appearance?.hasPromo ?? false,
  paused: appearance?.promoPaused ?? false,
});

export type PromoDealDraft = {
  serviceId: string;
  /** The new price as typed, without the currency. */
  amount: string;
  /** Empty = every day. */
  weekdays: number[];
};

/** What the editor changes. The image is not here: an upload saves at once. */
export type PromoDraft = {
  deals: PromoDealDraft[];
  expiresOn: string;
  text: string;
};

export const PROMO_STEPS = [
  { step: 1, label: "Cene" },
  { step: 2, label: "Rok" },
  { step: 3, label: "Slika i opis" },
  { step: 4, label: "Pregled" },
] as const;

export type PromoStep = (typeof PROMO_STEPS)[number]["step"];

export const parsePromoStep = (value: string | null): PromoStep | null => {
  const found = PROMO_STEPS.find((item) => String(item.step) === value);
  return found ? found.step : null;
};

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const cleanWeekdays = (value: unknown): number[] => {
  if (!Array.isArray(value)) return [];
  const days = value
    .map((item) => Number(item))
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  return [...new Set(days)].sort(
    (a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b),
  );
};

/**
 * The stored promotion as an editable draft, in the order of the price list.
 * A deal whose service is gone is left out: it could not be shown or saved.
 */
export const draftFromSaved = (
  saved: SavedPromo,
  services: Service[],
): PromoDraft => ({
  deals: services.flatMap((service) => {
    const deal = saved.deals.find((item) => item.serviceId === service.id);
    if (!deal) return [];
    return [
      {
        serviceId: service.id,
        amount: parsePrice(deal.price).amount,
        weekdays: cleanWeekdays(deal.weekdays),
      },
    ];
  }),
  expiresOn: saved.expiresOn,
  text: saved.text,
});

/** Reads a draft kept in the browser; anything that does not fit is dropped. */
export const parseStoredDraft = (
  raw: string | null,
  services: Service[],
): PromoDraft | null => {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const known = new Set(services.map((item) => item.id));
  const seen = new Set<string>();
  const deals: PromoDealDraft[] = [];
  for (const item of Array.isArray(record.deals) ? record.deals : []) {
    if (!item || typeof item !== "object") continue;
    const deal = item as Record<string, unknown>;
    const serviceId = typeof deal.serviceId === "string" ? deal.serviceId : "";
    if (!known.has(serviceId) || seen.has(serviceId)) continue;
    seen.add(serviceId);
    deals.push({
      serviceId,
      amount: typeof deal.amount === "string" ? deal.amount : "",
      weekdays: cleanWeekdays(deal.weekdays),
    });
  }
  return {
    deals,
    expiresOn:
      typeof record.expiresOn === "string"
        ? (normalizeDateKey(record.expiresOn) ?? "")
        : "",
    text: typeof record.text === "string" ? record.text : "",
  };
};

const dealSignature = (deals: PromoDealDraft[]) =>
  deals
    .map(
      (deal) =>
        `${deal.serviceId}|${deal.amount.trim()}|${cleanWeekdays(deal.weekdays).join(",")}`,
    )
    .sort()
    .join(";");

/** True when saving `a` would store the same promotion as `b`. */
export const sameDraft = (a: PromoDraft, b: PromoDraft) =>
  a.text.trim() === b.text.trim() &&
  a.expiresOn === b.expiresOn &&
  dealSignature(a.deals) === dealSignature(b.deals);

export const dealsMissingPrice = (deals: PromoDealDraft[]) =>
  deals.some((deal) => !deal.amount.trim());

export const MISSING_PRICE_MESSAGE =
  "Unesite novu cenu za svaku izabranu uslugu.";

export const isDraftEmpty = (draft: PromoDraft, imageUrl: string | null) =>
  !imageUrl &&
  !draft.text.trim() &&
  !draft.deals.some((deal) => deal.amount.trim());

/** One line of the promotion card. */
export type PromoRow = {
  serviceId: string;
  name: string;
  /** The regular price; null when the promo price is the same. */
  original: string | null;
  price: string;
  daysLabel: string;
  discount: string | null;
};

/** "Svim danima" or "Ponedeljkom i utorkom": one capital, as in a sentence. */
export const weekdaysLabel = (weekdays: number[]) => {
  if (weekdays.length === 0) return "Svim danima";
  const label = formatPromoWeekdaysInstrumental(weekdays);
  return label.charAt(0) + label.slice(1).toLowerCase();
};

const WEEKDAY_SHORT: Record<number, string> = {
  1: "Pon",
  2: "Uto",
  3: "Sre",
  4: "Čet",
  5: "Pet",
  6: "Sub",
  0: "Ned",
};

export const weekdaysShortLabel = (weekdays: number[]) =>
  cleanWeekdays(weekdays)
    .map((day) => WEEKDAY_SHORT[day])
    .join(", ");

const rowFor = (
  service: Service,
  price: string,
  weekdays: number[],
): PromoRow => {
  const changed = price.trim() !== service.price.trim();
  const label = changed ? discountLabel(price, service.price) : null;
  return {
    serviceId: service.id,
    name: service.name,
    original: changed ? service.price : null,
    price,
    daysLabel: weekdaysLabel(weekdays),
    // Without a percentage the label would only repeat the heading.
    discount: label && label.includes("%") ? label : null,
  };
};

/** Rows of the stored promotion, in the order of the price list. */
export const rowsFromSaved = (
  deals: PromoDeal[],
  services: Service[],
): PromoRow[] =>
  services.flatMap((service) => {
    const deal = deals.find((item) => item.serviceId === service.id);
    if (!deal || !deal.price.trim()) return [];
    return [rowFor(service, deal.price, deal.weekdays)];
  });

/** Rows the draft would give once saved. */
export const rowsFromDraft = (
  deals: PromoDealDraft[],
  services: Service[],
): PromoRow[] =>
  services.flatMap((service) => {
    const deal = deals.find((item) => item.serviceId === service.id);
    if (!deal || !deal.amount.trim()) return [];
    const price = formatPrice(deal.amount, parsePrice(service.price).currency);
    return [rowFor(service, price, deal.weekdays)];
  });

const AMOUNT_RE = /^\d[\d.,\s]*$/;

const savingFor = (deal: PromoDealDraft, service: Service) => {
  const regular = parsePrice(service.price);
  const amount = deal.amount.trim();
  if (!AMOUNT_RE.test(amount) || !AMOUNT_RE.test(regular.amount)) return null;
  const saving =
    sumPriceAmounts([service.price]) -
    sumPriceAmounts([formatPrice(amount, regular.currency)]);
  return Number.isFinite(saving)
    ? { saving, currency: regular.currency }
    : null;
};

/** True when both prices are numbers and the new one is not below the old. */
export const priceIsNotLower = (deal: PromoDealDraft, service: Service) => {
  const result = savingFor(deal, service);
  return result !== null && result.saving <= 0;
};

/**
 * The largest saving on one service, e.g. "400 RSD"; null when it cannot be
 * told (no prices yet, prices that are not numbers, two currencies).
 */
export const largestSaving = (
  deals: PromoDealDraft[],
  services: Service[],
): string | null => {
  let best = 0;
  let currency: Currency | null = null;
  for (const deal of deals) {
    const service = services.find((item) => item.id === deal.serviceId);
    if (!service) continue;
    const result = savingFor(deal, service);
    if (!result) continue;
    if (currency && currency !== result.currency) return null;
    currency = result.currency;
    best = Math.max(best, result.saving);
  }
  if (!currency || best <= 0) return null;
  const amount = new Intl.NumberFormat("sr-RS", {
    maximumFractionDigits: 2,
  }).format(best);
  return `${amount} ${currency}`;
};

const MONTH_GENITIVE = [
  "januara",
  "februara",
  "marta",
  "aprila",
  "maja",
  "juna",
  "jula",
  "avgusta",
  "septembra",
  "oktobra",
  "novembra",
  "decembra",
];

/** "31. decembra"; the year is added when it is not the current one. */
export const formatPromoDate = (dateKey: string, today: string) => {
  const key = normalizeDateKey(dateKey);
  if (!key) return "";
  const [year, month, day] = key.split("-").map(Number);
  const base = `${day}. ${MONTH_GENITIVE[month - 1] ?? ""}`;
  return key.slice(0, 4) === today.slice(0, 4) ? base : `${base} ${year}.`;
};

const dayNumber = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
};

const dayWord = (count: number) =>
  count % 10 === 1 && count % 100 !== 11 ? "dan" : "dana";

export type PromoStatus =
  | { kind: "open" }
  | { kind: "active"; daysLeft: number; until: string }
  | { kind: "expired"; until: string };

/** Same rule clients get: the last day counts, no date means no end. */
export const promoStatus = (expiresOn: string, today: string): PromoStatus => {
  const key = normalizeDateKey(expiresOn);
  if (!key) return { kind: "open" };
  const until = formatPromoDate(key, today);
  if (key < today) return { kind: "expired", until };
  return { kind: "active", daysLeft: dayNumber(key) - dayNumber(today), until };
};

export const OPEN_ENDED_TEXT = "Bez roka: promocija traje dok je ne obrišete.";

/** How long a running promotion still lasts; no full stop at the end. */
export const remainingText = (
  status: Extract<PromoStatus, { kind: "active" }>,
) =>
  status.daysLeft === 0
    ? `Danas je poslednji dan (${status.until})`
    : `Traje još ${status.daysLeft} ${dayWord(status.daysLeft)}, do ${status.until}`;

const monthEnd = (dateKey: string) => {
  const [year, month] = dateKey.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${dateKey.slice(0, 8)}${String(last).padStart(2, "0")}`;
};

/** Quick answers to "until when": a label and the date it stands for. */
export const expiryChoices = (today: string) => [
  { id: "7", label: "7 dana", value: addCalendarDays(today, 7) },
  { id: "30", label: "30 dana", value: addCalendarDays(today, 30) },
  { id: "month", label: "Do kraja meseca", value: monthEnd(today) },
];
