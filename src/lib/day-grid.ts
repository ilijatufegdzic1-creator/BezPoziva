import {
  type Appointment,
  type BusinessHours,
  dayBreaks,
  formatTime,
  isOnTimeOff,
  type TimeOff,
  toDateKey,
  weekdayInSalon,
} from "@/lib/booking";

/** Working hours per employee, capped by the salon's hours, and closed days. */
export type StaffSchedule = {
  hoursByEmployee: Record<string, BusinessHours[]>;
  /** Empty while the salon has not saved its own hours. */
  salonHours: BusinessHours[];
  closedDays: string[];
  /** Odmor per employee: days that person is away while the salon works. */
  timeOffByEmployee?: Record<string, TimeOff[]>;
};

export const EMPTY_STAFF_SCHEDULE: StaffSchedule = {
  hoursByEmployee: {},
  salonHours: [],
  closedDays: [],
  timeOffByEmployee: {},
};

/** Whether that employee is on time off (odmor) on `dateKey`. */
export const awayOn = (
  schedule: StaffSchedule,
  employeeId: string,
  dateKey: string,
) => isOnTimeOff(dateKey, schedule.timeOffByEmployee?.[employeeId]);

/** Column id for appointments without a (still existing) employee. */
export const UNASSIGNED_COLUMN_ID = "unassigned";

/** Free stretches shorter than this are not labelled. */
export const MIN_LABELLED_GAP = 15;

const DAY_MINUTES = 24 * 60;

export type MinuteRange = { start: number; end: number };

export type GridBlock = MinuteRange & {
  appointment: Appointment;
  /** Side-by-side position when appointments overlap in one column. */
  lane: number;
  lanes: number;
};

export type GridColumn = {
  id: string;
  name: string;
  /** Null when this person does not work that day. */
  working: MinuteRange | null;
  /** On time off (odmor) that day; `working` is null then. */
  timeOff?: boolean;
  /** Pauses inside working hours: shaded, and nothing is offered there. */
  pauses?: MinuteRange[];
  blocks: GridBlock[];
  /** Free time inside working hours, at least MIN_LABELLED_GAP long. */
  gaps: MinuteRange[];
};

export type DayGrid = {
  /** Whole hours, in minutes from midnight (salon time). */
  start: number;
  end: number;
  closed: boolean;
  columns: GridColumn[];
};

export const timeToMinutes = (value: string) => {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
};

export const minutesToTime = (value: number) =>
  `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

export const formatGap = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
};

/** Start and end of an appointment on dateKey, in salon-time minutes. */
const appointmentRange = (
  appointment: Appointment,
  dateKey: string,
): MinuteRange | null => {
  const startDate = new Date(appointment.startTime);
  const endDate = new Date(appointment.endTime);
  if (Number.isNaN(startDate.getTime()) || toDateKey(startDate) !== dateKey) {
    return null;
  }
  const start = timeToMinutes(formatTime(startDate));
  const length = Math.max(
    0,
    Math.round((endDate.getTime() - startDate.getTime()) / 60000),
  );
  return { start, end: Math.min(DAY_MINUTES, start + length) };
};

const workingRange = (
  hours: BusinessHours[] | undefined,
  weekday: number,
): MinuteRange | null => {
  const day = hours?.find((item) => item.day === weekday);
  if (!day?.enabled) return null;
  const start = timeToMinutes(day.start);
  const end = timeToMinutes(day.end);
  return start < end ? { start, end } : null;
};

/** The day's pauses (own and the salon's), cut to the working hours. */
const pauseRanges = (
  hours: BusinessHours[] | undefined,
  weekday: number,
  working: MinuteRange | null,
): MinuteRange[] => {
  const day = hours?.find((item) => item.day === weekday);
  if (!day || !working) return [];
  return dayBreaks(day)
    .map((pause) => ({
      start: Math.max(working.start, timeToMinutes(pause.start)),
      end: Math.min(working.end, timeToMinutes(pause.end)),
    }))
    .filter((range) => range.start < range.end);
};

/** Lays overlapping appointments side by side, like a calendar app. */
const placeBlocks = (
  items: Array<MinuteRange & { appointment: Appointment }>,
): GridBlock[] => {
  const sorted = [...items].sort(
    (a, b) => a.start - b.start || b.end - a.end,
  );
  const placed: GridBlock[] = [];
  let cluster: GridBlock[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;

  const closeCluster = () => {
    for (const block of cluster) block.lanes = laneEnds.length;
    cluster = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    if (item.start >= clusterEnd) closeCluster();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    const block: GridBlock = { ...item, lane, lanes: 1 };
    cluster.push(block);
    placed.push(block);
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  closeCluster();
  return placed;
};

const freeGaps = (working: MinuteRange | null, blocks: MinuteRange[]) => {
  if (!working) return [];
  const gaps: MinuteRange[] = [];
  let cursor = working.start;
  const sorted = [...blocks].sort((a, b) => a.start - b.start);
  for (const block of sorted) {
    if (block.start > cursor) {
      gaps.push({ start: cursor, end: Math.min(block.start, working.end) });
    }
    cursor = Math.max(cursor, block.end);
    if (cursor >= working.end) break;
  }
  if (cursor < working.end) gaps.push({ start: cursor, end: working.end });
  return gaps.filter((gap) => gap.end - gap.start >= MIN_LABELLED_GAP);
};

/**
 * One column per employee (or only `onlyEmployeeId`), plus a column for
 * appointments whose employee is unknown. An archived employee has a column
 * only on days with appointments of theirs, with nothing free in it. The hour range covers everyone's
 * working hours and every appointment, rounded out to whole hours; `pad`
 * widens it by that many minutes each way, and `cover` is a stretch that has
 * to be inside it too (an appointment being placed).
 */
export const buildDayGrid = ({
  dateKey,
  appointments,
  employees,
  schedule,
  onlyEmployeeId = null,
  pad = 0,
  cover = null,
}: {
  dateKey: string;
  appointments: Appointment[];
  employees: Array<{ id: string; name: string; archived?: boolean }>;
  schedule: StaffSchedule;
  onlyEmployeeId?: string | null;
  pad?: number;
  cover?: MinuteRange | null;
}): DayGrid | null => {
  const weekday = weekdayInSalon(dateKey);
  const closed = schedule.closedDays.includes(dateKey);
  const knownIds = new Set(employees.map((item) => item.id));

  const ranged = appointments
    .filter((item) => !onlyEmployeeId || item.staffId === onlyEmployeeId)
    .map((appointment) => {
      const range = appointmentRange(appointment, dateKey);
      return range ? { ...range, appointment } : null;
    })
    .filter((item): item is MinuteRange & { appointment: Appointment } =>
      Boolean(item),
    );

  const shown = onlyEmployeeId
    ? employees.filter((item) => item.id === onlyEmployeeId)
    : employees.filter(
        (item) =>
          !item.archived ||
          ranged.some((block) => block.appointment.staffId === item.id),
      );

  const columns: GridColumn[] = shown.map((employee) => {
    const own = ranged.filter((item) => item.appointment.staffId === employee.id);
    const gone = employee.archived === true;
    const timeOff = awayOn(schedule, employee.id, dateKey);
    const working =
      closed || timeOff || (gone && own.length === 0)
        ? null
        : workingRange(schedule.hoursByEmployee[employee.id], weekday);
    const pauses = pauseRanges(
      schedule.hoursByEmployee[employee.id],
      weekday,
      working,
    );
    return {
      id: employee.id,
      name: employee.name,
      working,
      timeOff,
      pauses,
      blocks: placeBlocks(own),
      gaps: gone ? [] : freeGaps(working, [...own, ...pauses]),
    };
  });

  const orphans = ranged.filter(
    (item) => !item.appointment.staffId || !knownIds.has(item.appointment.staffId),
  );
  if (!onlyEmployeeId && orphans.length > 0) {
    columns.push({
      id: UNASSIGNED_COLUMN_ID,
      name: "Bez zaposlenog",
      working: null,
      blocks: placeBlocks(orphans),
      gaps: [],
    });
  }

  const edges: MinuteRange[] = [
    ...columns.flatMap((column) => (column.working ? [column.working] : [])),
    ...ranged,
  ];
  if (edges.length === 0) {
    // Nobody works and nothing is booked: fall back to the salon's hours so
    // an open day still shows an empty grid to plan around.
    const salon = closed ? null : workingRange(schedule.salonHours, weekday);
    if (columns.length === 0 || (!salon && !cover)) return null;
    if (salon) edges.push(salon);
  }

  const from = Math.min(
    ...edges.map((item) => item.start - pad),
    ...(cover ? [cover.start] : []),
  );
  const to = Math.max(
    ...edges.map((item) => item.end + pad),
    ...(cover ? [cover.end] : []),
  );
  const start = Math.max(0, Math.floor(from / 60) * 60);
  const end = Math.min(DAY_MINUTES, Math.ceil(to / 60) * 60);

  return { start, end: Math.max(end, start + 60), closed, columns };
};

export type AgendaRow =
  | (MinuteRange & {
      kind: "appointment";
      appointment: Appointment;
      columnId: string;
      columnName: string;
    })
  | (MinuteRange & { kind: "gap" });

/**
 * The day as one list in time order. Free stretches are listed only when a
 * single person is shown: with several people "free" has no single meaning.
 */
export const buildDayAgenda = (grid: DayGrid): AgendaRow[] => {
  const rows: AgendaRow[] = grid.columns.flatMap((column) =>
    column.blocks.map((block) => ({
      kind: "appointment" as const,
      start: block.start,
      end: block.end,
      appointment: block.appointment,
      columnId: column.id,
      columnName: column.name,
    })),
  );
  if (grid.columns.length === 1) {
    rows.push(
      ...grid.columns[0].gaps.map((gap) => ({ kind: "gap" as const, ...gap })),
    );
  }
  const columnOrder = new Map(grid.columns.map((column, index) => [column.id, index]));
  const order = (row: AgendaRow) =>
    row.kind === "gap" ? -1 : (columnOrder.get(row.columnId) ?? 0);
  return rows.sort(
    (a, b) => a.start - b.start || order(a) - order(b) || a.end - b.end,
  );
};

/** Appointment count and labelled free time, per column and for the day. */
export const summarizeDay = (grid: DayGrid) => {
  const byColumn = grid.columns.map((column) => ({
    id: column.id,
    appointments: column.blocks.length,
    freeMinutes: column.gaps.reduce((sum, gap) => sum + gap.end - gap.start, 0),
  }));
  return {
    appointments: byColumn.reduce((sum, item) => sum + item.appointments, 0),
    freeMinutes: byColumn.reduce((sum, item) => sum + item.freeMinutes, 0),
    byColumn,
  };
};

/** "7 termina", "1 termin", "21 termin", "11 termina". */
export const termsLabel = (count: number) => {
  const lastTwo = count % 100;
  const last = count % 10;
  if (last === 1 && lastTwo !== 11) return `${count} termin`;
  return `${count} termina`;
};

export type PlacementOverlap = {
  appointment: Appointment;
  /** Minutes the two share. */
  minutes: number;
};

export type Placement = {
  /** Appointments it would run into, in the column that suits it best. */
  overlaps: PlacementOverlap[];
  /** Outside that person's working hours, or they do not work that day. */
  offHours: boolean;
  /** That person's working hours, to name them in the warning. */
  working: MinuteRange | null;
  /** Whose column the overlaps are in; null when they are tied to nobody. */
  columnName: string | null;
  /** Names of the people it fits with; empty when it does not fit. */
  free: string[];
  /**
   * Starts at the very minute another appointment of the only person shown
   * starts. The database keeps one start time per person, so this cannot be
   * saved even when overlapping is allowed.
   */
  sameStart: boolean;
  /** Free minutes after it, until the next appointment or closing; null unless it fits. */
  roomAfter: number | null;
};

const sharedMinutes = (a: MinuteRange, b: MinuteRange) =>
  Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));

/**
 * How an appointment would sit at `range` among the day's other appointments.
 * With several people shown (it is not tied to one of them yet) the person
 * with the most room counts, less one for every overlapping appointment that
 * is not tied to anyone either.
 */
export const placeInGrid = (grid: DayGrid, range: MinuteRange): Placement => {
  const overlapsIn = (column: GridColumn): PlacementOverlap[] =>
    column.blocks
      .map((block) => ({
        appointment: block.appointment,
        minutes: sharedMinutes(block, range),
      }))
      .filter((item) => item.minutes > 0);

  const people = grid.columns.filter((item) => item.id !== UNASSIGNED_COLUMN_ID);
  const unassigned = grid.columns.find((item) => item.id === UNASSIGNED_COLUMN_ID);
  const floating = unassigned ? overlapsIn(unassigned) : [];

  const rated = people.map((column) => {
    const overlaps = overlapsIn(column);
    const offHours =
      !column.working ||
      range.start < column.working.start ||
      range.end > column.working.end;
    return {
      column,
      overlaps,
      offHours,
      fits: overlaps.length === 0 && !offHours,
      shared: overlaps.reduce((sum, item) => sum + item.minutes, 0),
    };
  });

  const best = [...rated].sort(
    (a, b) =>
      Number(a.offHours) - Number(b.offHours) ||
      a.shared - b.shared ||
      a.overlaps.length - b.overlaps.length,
  )[0];
  if (!best) {
    return {
      overlaps: floating,
      offHours: true,
      working: null,
      columnName: null,
      free: [],
      sameStart: false,
      roomAfter: null,
    };
  }

  const free = rated.filter((item) => item.fits);
  const taken = best.fits && free.length - floating.length <= 0;
  const overlaps = taken ? floating : best.overlaps;
  const fits = best.fits && !taken;
  const { column } = best;

  let roomAfter: number | null = null;
  if (fits && column.working) {
    const next = column.blocks
      .map((block) => block.start)
      .filter((start) => start >= range.end)
      .sort((a, b) => a - b)[0];
    roomAfter = Math.min(next ?? column.working.end, column.working.end) - range.end;
  }

  return {
    overlaps,
    offHours: best.offHours,
    working: column.working,
    columnName: taken ? null : column.name,
    free: fits ? free.map((item) => item.column.name) : [],
    sameStart:
      people.length === 1 &&
      column.blocks.some((block) => block.start === range.start),
    roomAfter,
  };
};

/** A tap this close (in minutes) to a tidy spot lands on it. */
const SNAP_REACH = 10;

/**
 * Where a tap at `minutes` puts an appointment `duration` long: right after
 * or right before a neighbouring appointment (or the edge of working hours)
 * when the tap is near one, otherwise on the nearest quarter hour.
 */
export const snapPick = (minutes: number, column: GridColumn, duration: number) => {
  const tidy = [
    ...(column.working ? [column.working.start, column.working.end - duration] : []),
    ...column.blocks.flatMap((block) => [block.end, block.start - duration]),
  ].map((value) => Math.round(value / 5) * 5);
  const near = tidy
    .filter((value) => Math.abs(value - minutes) <= SNAP_REACH)
    .sort((a, b) => Math.abs(a - minutes) - Math.abs(b - minutes))[0];
  let snapped = near ?? Math.round(minutes / 15) * 15;

  // A tap into a free stretch that is long enough keeps the appointment
  // inside it, so it never runs into a neighbour by accident.
  const inside = column.blocks.some(
    (block) => block.start < minutes && minutes < block.end,
  );
  const from = Math.max(
    column.working?.start ?? 0,
    ...column.blocks.filter((block) => block.end <= minutes).map((block) => block.end),
  );
  const to = Math.min(
    column.working?.end ?? DAY_MINUTES,
    ...column.blocks
      .filter((block) => block.start >= minutes)
      .map((block) => block.start),
  );
  if (!inside && from <= minutes && minutes <= to) {
    const earliest = Math.ceil(from / 5) * 5;
    const latest = Math.floor((to - duration) / 5) * 5;
    if (earliest <= latest) {
      snapped = Math.max(earliest, Math.min(latest, snapped));
    }
  }
  return Math.max(0, Math.min(DAY_MINUTES - duration, snapped));
};
