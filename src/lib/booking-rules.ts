import { normalizePhone, toDateKey, toDateTime } from "@/lib/booking";

/**
 * What a salon decides about its clients' cancelling, moving and missed
 * appointments. Every rule has its own switch and is off until the owner
 * turns it on; the client's link is the only one that starts on.
 */
export type BookingRules = {
  /** The client may cancel or move only this long before the start. */
  cancelDeadlineEnabled: boolean;
  cancelDeadlineHours: number;
  /** How many of their own cancellations a client gets in a calendar month. */
  cancelLimitEnabled: boolean;
  cancelLimitPerMonth: number;
  /** After this many no-shows the phone number cannot book online. */
  noShowPauseEnabled: boolean;
  noShowPauseAfter: number;
  /** The link in the email lets the client cancel and move the appointment. */
  clientManageEnabled: boolean;
};

export const BOOKING_RULES_DEFAULT: BookingRules = {
  cancelDeadlineEnabled: false,
  cancelDeadlineHours: 12,
  cancelLimitEnabled: false,
  cancelLimitPerMonth: 3,
  noShowPauseEnabled: false,
  noShowPauseAfter: 3,
  clientManageEnabled: true,
};

export const BOOKING_RULE_LIMITS = {
  cancelDeadlineHours: { min: 1, max: 72 },
  cancelLimitPerMonth: { min: 1, max: 10 },
  noShowPauseAfter: { min: 1, max: 10 },
} as const;

export const BOOKING_RULES_COLUMNS =
  "cancel_deadline_enabled, cancel_deadline_hours, cancel_limit_enabled, cancel_limit_per_month, no_show_pause_enabled, no_show_pause_after, client_manage_enabled";

type RuleNumber = keyof typeof BOOKING_RULE_LIMITS;

/** A whole number inside the rule's range, or null when it is not one. */
export const parseRuleNumber = (key: RuleNumber, value: unknown) => {
  const number = typeof value === "number" ? value : Number(value);
  const { min, max } = BOOKING_RULE_LIMITS[key];
  if (!Number.isInteger(number) || number < min || number > max) return null;
  return number;
};

const numberOr = (key: RuleNumber, value: unknown) =>
  parseRuleNumber(key, value) ?? BOOKING_RULES_DEFAULT[key];

export const bookingRulesFromRow = (
  row: Record<string, unknown> | null | undefined,
): BookingRules => ({
  cancelDeadlineEnabled: row?.cancel_deadline_enabled === true,
  cancelDeadlineHours: numberOr("cancelDeadlineHours", row?.cancel_deadline_hours),
  cancelLimitEnabled: row?.cancel_limit_enabled === true,
  cancelLimitPerMonth: numberOr("cancelLimitPerMonth", row?.cancel_limit_per_month),
  noShowPauseEnabled: row?.no_show_pause_enabled === true,
  noShowPauseAfter: numberOr("noShowPauseAfter", row?.no_show_pause_after),
  clientManageEnabled: row?.client_manage_enabled !== false,
});

/** The key clients are grouped by; the same one the database keeps. */
export const clientPhoneKey = (phone: string) =>
  normalizePhone(phone) || phone.trim();

const HOUR_MS = 60 * 60 * 1000;

const counted = (count: number, one: string, few: string, many: string) => {
  const last = count % 10;
  const teen = count % 100 >= 11 && count % 100 <= 14;
  if (last === 1 && !teen) return `${count} ${one}`;
  if (last >= 2 && last <= 4 && !teen) return `${count} ${few}`;
  return `${count} ${many}`;
};

const hoursLabel = (hours: number) => counted(hours, "sat", "sata", "sati");

/** "3 nedolaska", "5 nedolazaka": after "posle" and as a plain count. */
export const noShowsLabel = (count: number) =>
  counted(count, "nedolaska", "nedolaska", "nedolazaka");

export type ManageBlock = "disabled" | "deadline" | "limit";

/**
 * Why the client may not move this appointment through the link, or null
 * when they may. The monthly limit counts cancellations only, so it never
 * stops a move.
 */
export const changeBlock = (input: {
  rules: BookingRules;
  startMs: number;
  nowMs: number;
}): ManageBlock | null => {
  const { rules } = input;
  if (!rules.clientManageEnabled) return "disabled";
  if (
    rules.cancelDeadlineEnabled &&
    input.startMs - input.nowMs < rules.cancelDeadlineHours * HOUR_MS
  ) {
    return "deadline";
  }
  return null;
};

/** Why the client may not cancel through the link, or null when they may. */
export const cancelBlock = (input: {
  rules: BookingRules;
  startMs: number;
  nowMs: number;
  /** Their own cancellations so far this calendar month. */
  cancelsThisMonth: number;
}): ManageBlock | null => {
  const blocked = changeBlock(input);
  if (blocked) return blocked;
  if (
    input.rules.cancelLimitEnabled &&
    input.cancelsThisMonth >= input.rules.cancelLimitPerMonth
  ) {
    return "limit";
  }
  return null;
};

const callSalon = (salonPhone?: string) => {
  const phone = salonPhone?.trim();
  return phone ? `Pozovite salon: ${phone}.` : "Pozovite salon.";
};

/** What the client reads instead of the button. */
export const manageBlockMessage = (
  block: ManageBlock,
  rules: BookingRules,
  salonPhone?: string,
) => {
  if (block === "deadline") {
    return `Termin se preko ovog linka može otkazati ili pomeriti najkasnije ${hoursLabel(rules.cancelDeadlineHours)} pre početka. ${callSalon(salonPhone)}`;
  }
  if (block === "limit") {
    return `Ovog meseca ste već iskoristili dozvoljena otkazivanja (${rules.cancelLimitPerMonth}). ${callSalon(salonPhone)}`;
  }
  return `Za otkazivanje ili promenu termina ${callSalon(salonPhone).replace("Pozovite", "pozovite")}`;
};

export const isBookingPaused = (rules: BookingRules, noShowCount: number) =>
  rules.noShowPauseEnabled && noShowCount >= rules.noShowPauseAfter;

export const BOOKING_PAUSED_FOR_CLIENT_MESSAGE =
  "Online zakazivanje za ovaj broj telefona trenutno nije dostupno. Pozovite salon da zakažete termin.";

/** The first moment of the salon's current calendar month. */
export const monthStartIso = (now = new Date()) =>
  toDateTime(`${toDateKey(now).slice(0, 7)}-01`, "00:00").toISOString();

/** One line for the settings list: which rules are on. */
export const bookingRulesSummary = (rules: BookingRules) => {
  const parts: string[] = [];
  if (rules.cancelDeadlineEnabled) {
    parts.push(`Rok ${rules.cancelDeadlineHours} h`);
  }
  if (rules.cancelLimitEnabled) {
    parts.push(`limit ${rules.cancelLimitPerMonth} mesečno`);
  }
  if (rules.noShowPauseEnabled) {
    parts.push(`pauza posle ${noShowsLabel(rules.noShowPauseAfter)}`);
  }
  if (!rules.clientManageEnabled) parts.push("link isključen");
  if (parts.length === 0) return "Sva pravila su isključena";
  const text = parts.join(" · ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
};

/* Ratings ---------------------------------------------------------------- */

export const REVIEW_DELAY_OPTIONS = [
  { value: 1, label: "1 h posle termina" },
  { value: 2, label: "2 h posle termina" },
  { value: 24, label: "Sutradan" },
] as const;

export type ReviewDelayHours = (typeof REVIEW_DELAY_OPTIONS)[number]["value"];

export type ReviewSettings = {
  enabled: boolean;
  delayHours: ReviewDelayHours;
};

export const REVIEW_SETTINGS_COLUMNS = "reviews_enabled, review_delay_hours";

export const parseReviewDelay = (value: unknown): ReviewDelayHours | null => {
  const number = typeof value === "number" ? value : Number(value);
  return number === 1 || number === 2 || number === 24 ? number : null;
};

export const reviewSettingsFromRow = (
  row: Record<string, unknown> | null | undefined,
): ReviewSettings => ({
  enabled: row?.reviews_enabled === true,
  delayHours: parseReviewDelay(row?.review_delay_hours) ?? 1,
});

export const reviewDelayLabel = (hours: ReviewDelayHours) =>
  REVIEW_DELAY_OPTIONS.find((item) => item.value === hours)?.label ?? "";

export const reviewSettingsSummary = (settings: ReviewSettings) =>
  settings.enabled
    ? `Mejl: ${reviewDelayLabel(settings.delayHours).toLowerCase()}`
    : "Isključeno";

/**
 * How long after its time a request may still go out. It keeps a salon that
 * has just switched ratings on from emailing everyone it saw last week.
 */
export const REVIEW_REQUEST_GRACE_MS = 6 * HOUR_MS;

export const REVIEW_DELAY_MAX_MS = 24 * HOUR_MS;

/** Whether the "rate us" email for an appointment should go out now. */
export const isReviewRequestDue = (input: {
  endMs: number;
  nowMs: number;
  delayHours: ReviewDelayHours;
}) => {
  if (!Number.isFinite(input.endMs)) return false;
  const dueAt = input.endMs + input.delayHours * HOUR_MS;
  return input.nowMs >= dueAt && input.nowMs < dueAt + REVIEW_REQUEST_GRACE_MS;
};

export const MAX_REVIEW_COMMENT = 500;

export const parseRating = (value: unknown) => {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 5 ? number : null;
};

/** Average to one decimal, as shown next to the stars; null without ratings. */
export const averageRating = (ratings: number[]) => {
  if (ratings.length === 0) return null;
  const sum = ratings.reduce((total, value) => total + value, 0);
  return Math.round((sum / ratings.length) * 10) / 10;
};

export const formatRating = (value: number) =>
  value.toFixed(1).replace(".", ",");
