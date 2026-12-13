import {
  type Appointment,
  type BusinessHours,
  formatTime,
  toDateKey,
  weekdayInSalon,
} from "@/lib/booking";

/** Working hours per employee, capped by the salon's hours, and closed days. */
export type StaffSchedule = {
  hoursByEmployee: Record<string, BusinessHours[]>;
  /** Empty while the salon has not saved its own hours. */
  salonHours: BusinessHours[];
  closedDays: string[];
};

export const EMPTY_STAFF_SCHEDULE: StaffSchedule = {
  hoursByEmployee: {},
  salonHours: [],
  closedDays: [],
};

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
 * appointments whose employee is unknown. The hour range covers everyone's
 * working hours and every appointment, rounded out to whole hours.
 */
export const buildDayGrid = ({
  dateKey,
  appointments,
  employees,
  schedule,
  onlyEmployeeId = null,
}: {
  dateKey: string;
  appointments: Appointment[];
  employees: Array<{ id: string; name: string }>;
  schedule: StaffSchedule;
  onlyEmployeeId?: string | null;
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
    : employees;

  const columns: GridColumn[] = shown.map((employee) => {
    const working = closed
      ? null
      : workingRange(schedule.hoursByEmployee[employee.id], weekday);
    const own = ranged.filter((item) => item.appointment.staffId === employee.id);
    return {
      id: employee.id,
      name: employee.name,
      working,
      blocks: placeBlocks(own),
      gaps: freeGaps(working, own),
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
    if (!salon || columns.length === 0) return null;
    edges.push(salon);
  }

  const start = Math.floor(Math.min(...edges.map((item) => item.start)) / 60) * 60;
  const end = Math.min(
    DAY_MINUTES,
    Math.ceil(Math.max(...edges.map((item) => item.end)) / 60) * 60,
  );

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
