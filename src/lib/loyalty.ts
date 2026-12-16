import { type Currency, formatDayLabel, toDateKey } from "@/lib/booking";

export type LoyaltyCurrency = Currency;

export const LOYALTY_MAX_GOAL = 20;
export const LOYALTY_MAX_REWARD = 120;
export const LOYALTY_MAX_TITLE = 60;
export const LOYALTY_MAX_TEXT = 600;
export const LOYALTY_DEFAULT_TITLE = "🎁 Program lojalnosti";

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

export const pointsWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11 ? "poen" : "poena";

const formatAmount = (value: number) =>
  new Intl.NumberFormat("sr-RS", { maximumFractionDigits: 2 }).format(value);

const formatFullDate = (dateKey: string) =>
  `${formatDayLabel(dateKey).date} ${dateKey.slice(0, 4)}.`;

export const loyaltySummaryLines = (settings: LoyaltySettings) => {
  const period =
    settings.startsOn && settings.endsOn
      ? `Važi od ${formatFullDate(settings.startsOn)} do ${formatFullDate(settings.endsOn)}`
      : settings.startsOn
        ? `Važi od ${formatFullDate(settings.startsOn)}`
        : settings.endsOn
          ? `Važi do ${formatFullDate(settings.endsOn)}`
          : "Važi bez vremenskog ograničenja";
  const lines = [period];
  if (settings.moneyPerPoint != null) {
    lines.push(`${formatAmount(settings.moneyPerPoint)} ${settings.currency} = 1 poen`);
  }
  if (settings.pointsGoal != null) {
    lines.push(
      `${settings.pointsGoal} ${pointsWord(settings.pointsGoal)} = ${settings.reward || "Nagrada"}`,
    );
  }
  return lines;
};

export const loyaltyGuestLines = (settings: LoyaltySettings) => {
  const lines: string[] = [];
  if (settings.moneyPerPoint != null) {
    lines.push(
      `Za svakih ${formatAmount(settings.moneyPerPoint)} ${settings.currency} potrošenih na usluge dobijate 1 poen.`,
    );
  }
  if (settings.pointsGoal != null) {
    const goal = `${settings.pointsGoal} ${pointsWord(settings.pointsGoal)}`;
    lines.push(
      settings.reward
        ? `Kada skupite ${goal}, dobijate: ${settings.reward.replace(/[.!\s]+$/, "")}.`
        : `Kada skupite ${goal}, dobijate nagradu.`,
    );
  }
  lines.push(
    "Poeni se računaju za termine na koje ste došli, a nagradu iskorišćavate u salonu.",
  );
  if (settings.endsOn) {
    lines.push(`Program traje do ${formatFullDate(settings.endsOn)}`);
  }
  lines.push(
    "Vaše osvojene poene možete da vidite preko emaila posle potvrđene rezervacije.",
  );
  return lines;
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
