/**
 * Arithmetic behind the owner panel: what a salon brings in per month, where
 * its subscription stands, what an agent is owed. Pure functions on date keys
 * (YYYY-MM-DD) and euro amounts, so they can be tested without a database.
 */

export type SalonPlan = "monthly" | "yearly";
export type SalonStatus = "active" | "paused" | "ended";
export type DomainKind = "ours" | "own" | "via_us";
export type PaymentKind = "subscription" | "setup" | "domain" | "other";
export type LeadStatus = "new" | "contacted" | "won" | "lost";

export const PLAN_LABEL: Record<SalonPlan, string> = {
  monthly: "Mesečno",
  yearly: "Godišnje",
};

export const STATUS_LABEL: Record<SalonStatus, string> = {
  active: "Aktivan",
  paused: "Pauziran",
  ended: "Ugašen",
};

export const DOMAIN_KIND_LABEL: Record<DomainKind, string> = {
  ours: "Koristi naš",
  own: "Ima svoj",
  via_us: "Uzeo preko nas",
};

export const PAYMENT_KIND_LABEL: Record<PaymentKind, string> = {
  subscription: "Pretplata",
  setup: "Izrada sajta",
  domain: "Domen",
  other: "Ostalo",
};

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  new: "Novo",
  contacted: "Javio se",
  won: "Dogovoreno",
  lost: "Odustao",
};

/** Default prices of one plan period, as listed on the marketing site. */
export const DEFAULT_PRICE_EUR: Record<SalonPlan, number> = {
  monthly: 30,
  yearly: 300,
};

/** A new salon uses the site free for this many days, with no card or payment. */
export const TRIAL_DAYS = 30;
/** Note on the 0 € subscription row that marks the free period on the card. */
export const TRIAL_NOTE = "Probni period";

/** How a new salon's subscription starts. */
export type SalonStart = "trial" | "paid" | "later";

/** True while every subscription row is the free period: nothing paid yet. */
export const onTrial = (
  payments: ReadonlyArray<{ kind: PaymentKind; amountEur: number; note: string | null }>,
) => {
  const subscriptions = payments.filter((payment) => payment.kind === "subscription");
  return (
    subscriptions.some((payment) => payment.note === TRIAL_NOTE) &&
    subscriptions.every((payment) => payment.amountEur === 0)
  );
};

export const EXPIRING_SOON_DAYS = 7;
export const QUIET_SALON_DAYS = 14;

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isDateKey = (value: string | null | undefined): value is string =>
  typeof value === "string" &&
  DATE_KEY_RE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const toUtc = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
};

const fromUtc = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Whole days from `today` to `dateKey`; negative when it has passed. */
export const daysUntil = (dateKey: string, today: string) =>
  Math.round((toUtc(dateKey) - toUtc(today)) / 86_400_000);

/** Same day `months` later; the 31st lands on the month's last day. */
export const addMonths = (dateKey: string, months: number) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return fromUtc(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(day, lastDay)),
  );
};

export const addDays = (dateKey: string, count: number) =>
  fromUtc(toUtc(dateKey) + count * 86_400_000);

/**
 * Where "paid until" lands after one more period is paid. A salon that pays
 * early keeps the days it already has; one that pays late starts from today.
 */
export const nextPaidUntil = (
  plan: SalonPlan,
  paidUntil: string | null,
  today: string,
) => {
  const from = isDateKey(paidUntil) && paidUntil > today ? paidUntil : today;
  return addMonths(from, plan === "yearly" ? 12 : 1);
};

/** What the salon is worth per month; a yearly plan is spread over 12. */
export const monthlyRevenue = (plan: SalonPlan | null, priceEur: number) => {
  if (!plan || !Number.isFinite(priceEur) || priceEur <= 0) return 0;
  return plan === "yearly" ? priceEur / 12 : priceEur;
};

export type PaymentState = "none" | "ok" | "soon" | "overdue";

export const paymentState = (
  paidUntil: string | null,
  today: string,
  soonDays = EXPIRING_SOON_DAYS,
): PaymentState => {
  if (!isDateKey(paidUntil)) return "none";
  const days = daysUntil(paidUntil, today);
  if (days < 0) return "overdue";
  return days <= soonDays ? "soon" : "ok";
};

/**
 * Serbian plural: 1 salon, 2 salona, 5 salona; 21 dan, 22 dana, 11 dana.
 * `few` is the form for 2-4, `many` for 5 and up.
 */
export const plural = (count: number, one: string, few: string, many: string) => {
  const n = Math.abs(Math.trunc(count)) % 100;
  const last = n % 10;
  if (n >= 11 && n <= 14) return many;
  if (last === 1) return one;
  return last >= 2 && last <= 4 ? few : many;
};

const days = (count: number) => `${count} ${plural(count, "dan", "dana", "dana")}`;

export const paymentStateLabel = (paidUntil: string | null, today: string) => {
  if (!isDateKey(paidUntil)) return "Nije uneto";
  const left = daysUntil(paidUntil, today);
  if (left < 0) return `Kasni ${days(-left)}`;
  if (left === 0) return "Ističe danas";
  if (left === 1) return "Ističe sutra";
  return `Još ${days(left)}`;
};

export const commissionTotals = (
  rows: ReadonlyArray<{ amountEur: number; paidOn: string | null }>,
) => {
  let earned = 0;
  let paid = 0;
  for (const row of rows) {
    earned += row.amountEur;
    if (row.paidOn) paid += row.amountEur;
  }
  return { earned, paid, owed: earned - paid };
};

/** "1.250 €", "33,33 €": dot for thousands, comma for cents, as in Serbian. */
export const formatEur = (amount: number) => {
  const rounded = Math.round(amount * 100) / 100;
  const whole = Number.isInteger(rounded);
  const [int, cents] = Math.abs(rounded).toFixed(whole ? 0 : 2).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${rounded < 0 ? "−" : ""}${grouped}${cents ? `,${cents}` : ""} €`;
};

/** "12. 3. 2027." */
export const formatDateKey = (dateKey: string | null | undefined) => {
  if (!isDateKey(dateKey)) return "";
  const [year, month, day] = dateKey.split("-").map(Number);
  return `${day}. ${month}. ${year}.`;
};

/** Amount typed by a person: "40", "40,5", " 1.250,00 ". NaN when not a number. */
export const parseEur = (input: string) => {
  const text = input.trim().replace(/\s|€/g, "");
  if (!text) return Number.NaN;
  const normalized = text.includes(",")
    ? text.replace(/\./g, "").replace(",", ".")
    : text;
  return /^\d+(\.\d{1,2})?$/.test(normalized) ? Number(normalized) : Number.NaN;
};
