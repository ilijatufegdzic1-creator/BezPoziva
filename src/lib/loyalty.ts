import { type Currency, formatDayLabel, toDateKey } from "@/lib/booking";

export type LoyaltyCurrency = Currency;

export const LOYALTY_MAX_GOAL = 20;
export const LOYALTY_MAX_REWARD = 120;
export const LOYALTY_MAX_TITLE = 60;
export const LOYALTY_MAX_TEXT = 600;

export type LoyaltySettings = {
  enabled: boolean;
  startsOn: string;
  endsOn: string;
  moneyPerPoint: number | null;
  currency: LoyaltyCurrency;
  pointsGoal: number | null;
  reward: string;
  title: string;
  text: string;
};

export type ClientLoyalty = {
  points: number;
  goal: number;
  ready: boolean;
  redeemedCount: number;
  lastReward: { when: string; text: string } | null;
};

export const LOYALTY_SETTINGS_COLUMNS =
  "loyalty_enabled, loyalty_starts_on, loyalty_ends_on, loyalty_money_per_point, loyalty_currency, loyalty_points_goal, loyalty_reward, loyalty_title, loyalty_text";

export type LoyaltySettingsRow = {
  loyalty_enabled?: boolean | null;
  loyalty_starts_on?: string | null;
  loyalty_ends_on?: string | null;
  loyalty_money_per_point?: number | string | null;
  loyalty_currency?: string | null;
  loyalty_points_goal?: number | null;
  loyalty_reward?: string | null;
  loyalty_title?: string | null;
  loyalty_text?: string | null;
};

export const loyaltySettingsFromRow = (
  row: LoyaltySettingsRow | null | undefined,
): LoyaltySettings => {
  const rate = Number(row?.loyalty_money_per_point);
  const goal = Number(row?.loyalty_points_goal);
  return {
    enabled: row?.loyalty_enabled === true,
    startsOn: row?.loyalty_starts_on?.slice(0, 10) ?? "",
    endsOn: row?.loyalty_ends_on?.slice(0, 10) ?? "",
    moneyPerPoint: Number.isFinite(rate) && rate > 0 ? rate : null,
    currency: row?.loyalty_currency === "EUR" ? "EUR" : "RSD",
    pointsGoal: Number.isInteger(goal) && goal > 0 ? goal : null,
    reward: row?.loyalty_reward?.trim() ?? "",
    title: row?.loyalty_title?.trim() ?? "",
    text: row?.loyalty_text?.trim() ?? "",
  };
};

export const loyaltyConfigured = (settings: LoyaltySettings) =>
  settings.enabled &&
  settings.moneyPerPoint != null &&
  settings.pointsGoal != null;

export const loyaltyActiveOn = (settings: LoyaltySettings, dateKey: string) =>
  loyaltyConfigured(settings) &&
  (!settings.startsOn || dateKey >= settings.startsOn) &&
  (!settings.endsOn || dateKey <= settings.endsOn);

export type ClientLoyaltyRow = {
  phone_key: string;
  points: number | null;
  goal: number | null;
  redeemed_count: number | null;
  last_redeemed_at: string | null;
  last_reward_text: string | null;
};

export const clientLoyaltyFromRow = (row: ClientLoyaltyRow): ClientLoyalty => {
  const goal = Math.max(1, row.goal ?? 1);
  const points = Math.max(0, row.points ?? 0);
  const redeemedAt = row.last_redeemed_at ? new Date(row.last_redeemed_at) : null;
  return {
    points,
    goal,
    ready: points >= goal,
    redeemedCount: Math.max(0, row.redeemed_count ?? 0),
    lastReward:
      redeemedAt && !Number.isNaN(redeemedAt.getTime())
        ? {
            when: formatDayLabel(toDateKey(redeemedAt)).date,
            text: row.last_reward_text?.trim() || "Nagrada",
          }
        : null,
  };
};

/** Clients collect „pečati“; the code and the database call them points. */
export const stampsWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11 ? "pečat" : "pečata";

export const formatLoyaltyAmount = (value: number) =>
  new Intl.NumberFormat("sr-RS", { maximumFractionDigits: 2 }).format(value);

/** In numbers („21. 12. 2026.“), so it fits after both „od“ and „do“. */
export const formatLoyaltyDate = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return `${day}. ${month}. ${year}.`;
};

/**
 * An amount as typed, with dots between thousands and a comma before
 * decimals: „2.000“, „2000“, „12,5“. Null when empty, NaN when it is not a
 * number.
 */
export const parseLoyaltyAmount = (value: string) => {
  const compact = value.replace(/\s/g, "");
  if (!compact) return null;
  const normalized =
    compact.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(compact)
      ? compact.replaceAll(".", "").replace(",", ".")
      : compact;
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : Number.NaN;
};

/** The facts under the stamps; the salon's own words are shown apart. */
export const loyaltyRuleLines = (
  settings: Pick<LoyaltySettings, "moneyPerPoint" | "currency" | "endsOn">,
) => {
  const lines: string[] = [];
  if (settings.moneyPerPoint != null) {
    lines.push(
      `1 pečat za svakih ${formatLoyaltyAmount(settings.moneyPerPoint)} ${settings.currency}.`,
    );
  }
  if (settings.endsOn) {
    lines.push(`Program traje do ${formatLoyaltyDate(settings.endsOn)}`);
  }
  return lines;
};

export const LOYALTY_PHONE_NOTE =
  "Pečati se pamte po broju telefona. Pri zakazivanju uvek upišite isti broj.";

export const loyaltyPeriodLabel = (
  settings: Pick<LoyaltySettings, "startsOn" | "endsOn">,
) => {
  const from = settings.startsOn
    ? `Od ${formatLoyaltyDate(settings.startsOn)}`
    : "Sa svim ranijim terminima";
  return settings.endsOn
    ? `${from} do ${formatLoyaltyDate(settings.endsOn)}`
    : `${from}, dok ga ne isključite`;
};

/**
 * Stamps are counted from past appointments every time, so new rules change
 * what clients already have. A program that was never on (no amount yet) has
 * nothing to change, and neither has an end that is still ahead.
 */
export const loyaltyChangeRecounts = (
  before: LoyaltySettings,
  after: LoyaltySettings,
  today: string,
) => {
  if (before.moneyPerPoint == null || !after.enabled) return false;
  const ended = (endsOn: string) => endsOn !== "" && endsOn < today;
  return (
    before.moneyPerPoint !== after.moneyPerPoint ||
    before.currency !== after.currency ||
    before.startsOn !== after.startsOn ||
    (before.endsOn !== after.endsOn &&
      (ended(before.endsOn) || ended(after.endsOn)))
  );
};

export const loyaltyEmailLines = (loyalty: ClientLoyalty) => {
  const stamps = `Pečati: ${loyalty.points}/${loyalty.goal}`;
  const lines = [
    "Program lojalnosti",
    `${stamps} · Iskorišćene nagrade: ${loyalty.redeemedCount}${
      loyalty.ready ? " · Nagrada spremna" : ""
    }`,
  ];
  if (loyalty.lastReward) {
    lines.push(
      `Poslednja nagrada: ${loyalty.lastReward.when} · ${loyalty.lastReward.text}`,
    );
  }
  return lines;
};
