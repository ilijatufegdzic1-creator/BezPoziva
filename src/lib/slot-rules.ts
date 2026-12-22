/**
 * „Pravila zakazivanja“: which times a salon offers to its clients. They hold
 * for what clients do online; the salon itself writes an appointment in
 * whenever it likes.
 */
export const SLOT_STEP_OPTIONS = [15, 30, 60] as const;
export const SLOT_BUFFER_OPTIONS = [0, 5, 10, 15] as const;
/** In minutes; 0 is no limit. */
export const MIN_NOTICE_OPTIONS = [0, 60, 120, 240, 1440] as const;
export const CANCEL_NOTICE_OPTIONS = [0, 120, 720, 1440] as const;
export const HORIZON_OPTIONS = ["2w", "1m", "2m", "3m"] as const;

export type BookingHorizon = (typeof HORIZON_OPTIONS)[number];

/** How a day fills up. */
export type SlotFill = {
  /** From one offered time to the next, in minutes. */
  stepMinutes: (typeof SLOT_STEP_OPTIONS)[number];
  /** Offer the moment the previous appointment ends. */
  offerAfter: boolean;
  /** Offer the time that ends just as the next appointment starts. */
  offerBefore: boolean;
  /** Allow gaps too short for the salon's shortest service. */
  shortGaps: boolean;
  /** Between appointments offer only the times that touch one. */
  onlyAdjacent: boolean;
  /** Kept free between two appointments, in minutes. */
  bufferMinutes: (typeof SLOT_BUFFER_OPTIONS)[number];
};

export type SlotRules = SlotFill & {
  /** The latest a client can still book, in minutes before the start. */
  minNoticeMinutes: (typeof MIN_NOTICE_OPTIONS)[number];
  horizon: BookingHorizon;
  /** The latest a client can still cancel or change a confirmed appointment. */
  cancelNoticeMinutes: (typeof CANCEL_NOTICE_OPTIONS)[number];
};

const HALF_HOURS: SlotFill = {
  stepMinutes: 30,
  offerAfter: false,
  offerBefore: false,
  shortGaps: true,
  onlyAdjacent: false,
  bufferMinutes: 0,
};

/** How every salon starts, and how all of them worked before the rules. */
export const DEFAULT_SLOT_RULES: SlotRules = {
  ...HALF_HOURS,
  minNoticeMinutes: 0,
  horizon: "2m",
  cancelNoticeMinutes: 0,
};

export const SLOT_PRESETS = [
  {
    id: "half-hours",
    label: "Na pola sata",
    detail: "Redom na svakih 30 minuta",
    fill: HALF_HOURS,
  },
  {
    id: "no-gaps",
    label: "Bez rupa",
    detail: "Uz zakazane termine, bez kratkih rupa",
    fill: {
      ...HALF_HOURS,
      offerAfter: true,
      offerBefore: true,
      shortGaps: false,
    },
  },
  {
    id: "tight",
    label: "Zbijeno",
    detail: "Samo uz već zakazane termine",
    fill: {
      ...HALF_HOURS,
      offerAfter: true,
      offerBefore: true,
      shortGaps: false,
      onlyAdjacent: true,
    },
  },
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  detail: string;
  fill: SlotFill;
}>;

const FILL_KEYS = Object.keys(HALF_HOURS) as Array<keyof SlotFill>;

/** The ready-made way these rules match; null when the salon made its own. */
export const slotPresetOf = (rules: SlotFill) =>
  SLOT_PRESETS.find(({ fill }) =>
    FILL_KEYS.every((key) => fill[key] === rules[key]),
  ) ?? null;

export const horizonLabel = (horizon: BookingHorizon) =>
  ({ "2w": "2 nedelje", "1m": "1 mesec", "2m": "2 meseca", "3m": "3 meseca" })[
    horizon
  ];

/** „1 sat“, „2 sata“, „12 sati“, for the whole hours the rules use. */
export const hoursLabel = (minutes: number) => {
  const hours = Math.round(minutes / 60);
  const last = hours % 10;
  const teen = hours % 100 >= 11 && hours % 100 <= 14;
  if (last === 1 && !teen) return `${hours} sat`;
  if (last >= 2 && last <= 4 && !teen) return `${hours} sata`;
  return `${hours} sati`;
};

export const slotRulesSummary = (rules: SlotRules) =>
  [
    slotPresetOf(rules)?.label ?? "Vaša pravila",
    `do ${horizonLabel(rules.horizon).replace("1 mesec", "mesec dana")} unapred`,
  ].join(" · ");

export const SLOT_RULES_COLUMNS =
  "slot_step_minutes, slot_after, slot_before, slot_short_gaps, slot_only_adjacent, slot_buffer_minutes, min_notice_minutes, booking_horizon, cancel_notice_minutes";

const oneOf = <T>(options: readonly T[], value: unknown, fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/** From a site_settings row; anything missing or unknown is the default. */
export const slotRulesFromRow = (
  row: Record<string, unknown> | null | undefined,
): SlotRules => ({
  stepMinutes: oneOf(SLOT_STEP_OPTIONS, row?.slot_step_minutes, 30),
  offerAfter: row?.slot_after === true,
  offerBefore: row?.slot_before === true,
  shortGaps: row?.slot_short_gaps !== false,
  onlyAdjacent: row?.slot_only_adjacent === true,
  bufferMinutes: oneOf(SLOT_BUFFER_OPTIONS, row?.slot_buffer_minutes, 0),
  minNoticeMinutes: oneOf(MIN_NOTICE_OPTIONS, row?.min_notice_minutes, 0),
  horizon: oneOf(HORIZON_OPTIONS, row?.booking_horizon, "2m"),
  cancelNoticeMinutes: oneOf(CANCEL_NOTICE_OPTIONS, row?.cancel_notice_minutes, 0),
});

/** The columns for the rules that are passed. */
export const slotRulesToRow = (rules: Partial<SlotRules>) => {
  const columns: Record<keyof SlotRules, string> = {
    stepMinutes: "slot_step_minutes",
    offerAfter: "slot_after",
    offerBefore: "slot_before",
    shortGaps: "slot_short_gaps",
    onlyAdjacent: "slot_only_adjacent",
    bufferMinutes: "slot_buffer_minutes",
    minNoticeMinutes: "min_notice_minutes",
    horizon: "booking_horizon",
    cancelNoticeMinutes: "cancel_notice_minutes",
  };
  const row: Record<string, unknown> = {};
  for (const key of Object.keys(columns) as Array<keyof SlotRules>) {
    if (rules[key] !== undefined) row[columns[key]] = rules[key];
  }
  return row;
};

/** Whether a confirmed appointment can still be cancelled or changed online. */
export const withinCancelNotice = (
  rules: SlotRules,
  startTime: string,
  now = Date.now(),
) =>
  new Date(startTime).getTime() - now >= rules.cancelNoticeMinutes * 60_000;

export const cancelNoticeMessage = (rules: SlotRules, salonPhone = "") => {
  const phone = salonPhone.trim();
  return `Otkazivanje i promena preko linka mogući su najkasnije ${hoursLabel(rules.cancelNoticeMinutes)} pre termina. Pozovite salon${phone ? `: ${phone}` : ""}.`;
};

/** Times in milliseconds. */
type Block = {
  start: number;
  end: number;
  /** An appointment; false for a pause, which leaves no gap to worry about. */
  appointment: boolean;
};

export type SlotStart = {
  at: number;
  /** 2 right after an appointment, 1 right before one, 0 on the grid. */
  rank: 0 | 1 | 2;
};

const MINUTE = 60_000;

/** Whether the plain grid is enough to answer what is free. */
export const isPlainGrid = (fill: SlotFill) =>
  !fill.offerAfter &&
  !fill.offerBefore &&
  !fill.onlyAdjacent &&
  fill.shortGaps &&
  fill.bufferMinutes === 0;

/**
 * The times one employee could start at on one day. The grid counts from
 * `anchor`; nothing starts before `earliest`.
 */
export const employeeStarts = (input: {
  open: number;
  close: number;
  blocks: Block[];
  anchor: number;
  earliest: number;
  durationMinutes: number;
  /** The shortest service this employee does. */
  shortestMinutes: number;
  fill: SlotFill;
}): SlotStart[] => {
  const { fill, anchor } = input;
  const step = fill.stepMinutes * MINUTE;
  const buffer = fill.bufferMinutes * MINUTE;
  const duration = input.durationMinutes * MINUTE;
  const shortest = input.shortestMinutes * MINUTE;

  // The free stretches, and which of their ends touch an appointment.
  const gaps: Array<{ start: number; end: number; after: boolean; before: boolean }> = [];
  let cursor = input.open;
  let after = false;
  const addGap = (end: number, before: boolean) => {
    const start = Math.max(cursor, input.earliest);
    if (end - start >= duration) {
      gaps.push({ start, end, after: after && start === cursor, before });
    }
  };
  const blocks = input.blocks
    .map((block) =>
      block.appointment
        ? { ...block, start: block.start - buffer, end: block.end + buffer }
        : block,
    )
    .sort((a, b) => a.start - b.start);
  for (const block of blocks) {
    if (block.end <= input.open || block.start >= input.close) continue;
    addGap(Math.min(block.start, input.close), block.appointment);
    if (block.end > cursor) {
      cursor = block.end;
      after = block.appointment;
    }
  }
  addGap(input.close, false);

  const starts = (allowShortGaps: boolean) => {
    const found: SlotStart[] = [];
    for (const gap of gaps) {
      const last = gap.end - duration;
      const fits = (at: number) => {
        if (at < gap.start || at > last) return false;
        if (allowShortGaps) return true;
        const left = at - gap.start;
        const right = last - at;
        return (
          (!gap.after || left === 0 || left >= shortest) &&
          (!gap.before || right === 0 || right >= shortest)
        );
      };
      const touches = gap.after || gap.before;
      if (gap.after && (fill.offerAfter || fill.onlyAdjacent) && fits(gap.start)) {
        found.push({ at: gap.start, rank: 2 });
      }
      if (gap.before && (fill.offerBefore || fill.onlyAdjacent) && fits(last)) {
        found.push({ at: last, rank: 1 });
      }
      if (fill.onlyAdjacent && touches) continue;
      const steps = Math.max(0, Math.ceil((gap.start - anchor) / step));
      for (let at = anchor + steps * step; at <= last; at += step) {
        if (fits(at)) found.push({ at, rank: 0 });
      }
    }
    return found;
  };

  const found = starts(fill.shortGaps);
  // Better a short gap than a day with room and nothing to choose.
  return found.length > 0 || fill.shortGaps ? found : starts(true);
};

/**
 * One time per step, so more ways to start do not mean more buttons: within
 * a step the one that touches an appointment stays.
 */
export const thinStarts = (starts: SlotStart[], anchor: number, stepMinutes: number) => {
  const step = stepMinutes * MINUTE;
  const kept = new Map<number, SlotStart>();
  for (const start of starts) {
    const key = Math.floor((start.at - anchor) / step);
    const current = kept.get(key);
    if (
      !current ||
      start.rank > current.rank ||
      (start.rank === current.rank && start.at < current.at)
    ) {
      kept.set(key, start);
    }
  }
  return [...kept.values()].map((start) => start.at).sort((a, b) => a - b);
};
