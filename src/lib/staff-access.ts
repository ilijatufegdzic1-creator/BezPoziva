import type { Appointment } from "@/lib/booking";

/**
 * What employees may see and do on their own page (/tim). One set for the
 * whole salon, chosen by the owner. Pure and client-safe: the settings page
 * and the server both read it.
 */

/** How much of a colleague's day an employee sees. */
export type TeamCalendar = "none" | "busy" | "full";

export type StaffPermissions = {
  /** Colleagues' appointments: hidden, only "busy", or with client and service. */
  teamCalendar: TeamCalendar;
  /** Colleagues' working hours. */
  teamHours: boolean;
  /** The client's phone number on the employee's own appointments. */
  clientPhone: boolean;
  /** See and change the salon's note about the client of an own appointment. */
  clientNote: boolean;
  /**
   * See when the client of an own appointment came before, for what and to
   * whom.
   */
  clientHistory: boolean;
  markNoShow: boolean;
  /** Write in a new appointment, for themselves only. */
  book: boolean;
  /** Cancel or move their own appointment, and move a request asked of them. */
  cancelMove: boolean;
  /**
   * Confirm a request that waits for the salon: one asked of them, or one
   * booked as "first available" that they could take.
   */
  confirmRequests: boolean;
  /** Turn down a waiting request that was asked of them. */
  rejectRequests: boolean;
  /** Change their own working hours. */
  editHours: boolean;
  ownEarnings: boolean;
  ownReviews: boolean;
};

export type StaffPresetId = "own" | "team" | "trust";

export const STAFF_PRESETS: Record<StaffPresetId, StaffPermissions> = {
  own: {
    teamCalendar: "none",
    teamHours: false,
    clientPhone: true,
    clientNote: false,
    clientHistory: false,
    markNoShow: true,
    book: false,
    cancelMove: false,
    confirmRequests: false,
    rejectRequests: false,
    editHours: false,
    ownEarnings: false,
    ownReviews: true,
  },
  team: {
    teamCalendar: "busy",
    teamHours: true,
    clientPhone: true,
    clientNote: false,
    clientHistory: false,
    markNoShow: true,
    book: true,
    cancelMove: false,
    confirmRequests: false,
    rejectRequests: false,
    editHours: false,
    ownEarnings: false,
    ownReviews: true,
  },
  trust: {
    teamCalendar: "full",
    teamHours: true,
    clientPhone: true,
    clientNote: true,
    clientHistory: true,
    markNoShow: true,
    book: true,
    cancelMove: true,
    confirmRequests: true,
    rejectRequests: true,
    editHours: true,
    ownEarnings: true,
    ownReviews: true,
  },
};

export const STAFF_PRESET_OPTIONS: Array<{
  id: StaffPresetId;
  label: string;
  hint: string;
}> = [
  {
    id: "own",
    label: "Samo svoj raspored",
    hint: "Vidi svoje termine i označava nedolazak. Kolege ne vidi.",
  },
  {
    id: "team",
    label: "Tim",
    hint: "Vidi i kada su kolege zauzete, i upisuje sebi nov termin.",
  },
  {
    id: "trust",
    label: "Puno poverenje",
    hint: "Vidi sve termine kolega, istoriju svojih klijenata, potvrđuje i odbija zahteve, otkazuje i pomera svoje termine, menja svoje radno vreme.",
  },
];

/** How far back an employee can go through their days. */
export const STAFF_DAYS_BACK = 365;

/** How far ahead their page holds appointments, today included. */
export const STAFF_DAYS_AHEAD = 60;

/** What a salon has until its owner chooses otherwise. */
export const STAFF_PERMISSIONS_DEFAULT = STAFF_PRESETS.team;

const TEAM_CALENDARS: TeamCalendar[] = ["none", "busy", "full"];

const FLAGS = [
  "teamHours",
  "clientPhone",
  "clientNote",
  "clientHistory",
  "markNoShow",
  "book",
  "cancelMove",
  "confirmRequests",
  "rejectRequests",
  "editHours",
  "ownEarnings",
  "ownReviews",
] as const satisfies ReadonlyArray<keyof StaffPermissions>;

/**
 * Reads the stored value. Anything missing or of the wrong kind falls back
 * to the default, so a half-written value can never open more than the
 * default does.
 */
export const parseStaffPermissions = (value: unknown): StaffPermissions => {
  const source =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const result = { ...STAFF_PERMISSIONS_DEFAULT };
  if (TEAM_CALENDARS.includes(source.teamCalendar as TeamCalendar)) {
    result.teamCalendar = source.teamCalendar as TeamCalendar;
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] === "boolean") result[flag] = source[flag];
  }
  return result;
};

/** The ready-made choice these permissions match, or null for a custom mix. */
export const presetOf = (permissions: StaffPermissions): StaffPresetId | null =>
  STAFF_PRESET_OPTIONS.find(({ id }) => {
    const preset = STAFF_PRESETS[id];
    return (
      preset.teamCalendar === permissions.teamCalendar &&
      FLAGS.every((flag) => preset[flag] === permissions[flag])
    );
  })?.id ?? null;

/** One line for the settings list. */
export const staffPermissionsSummary = (permissions: StaffPermissions) => {
  const preset = presetOf(permissions);
  return preset
    ? (STAFF_PRESET_OPTIONS.find((item) => item.id === preset)?.label ?? "")
    : "Prilagođeno";
};

/** Whether the page has anything to show about colleagues. */
export const seesTeam = (permissions: StaffPermissions) =>
  permissions.teamCalendar !== "none" || permissions.teamHours;

/**
 * An employee's own appointment as their page may hold it. The email is never
 * needed there; the phone only when the salon allows it.
 */
export const ownAppointmentForStaff = (
  appointment: Appointment,
  permissions: StaffPermissions,
): Appointment => ({
  ...appointment,
  email: "",
  phone: permissions.clientPhone ? appointment.phone : "",
});

/** Whether the page has a „Čeka potvrdu“ part at all. */
export const handlesRequests = (permissions: StaffPermissions) =>
  permissions.confirmRequests || permissions.rejectRequests;

/**
 * The waiting requests an employee's page holds, out of all the salon's:
 * those asked of this employee, and, for one who may confirm, those booked
 * as "first available" whose every service the employee does. The second
 * kind belongs to whoever confirms it first.
 */
export const requestsForStaff = (
  pending: Appointment[],
  employeeId: string,
  ownServiceIds: string[],
  permissions: StaffPermissions,
): Appointment[] => {
  if (!handlesRequests(permissions)) return [];
  return pending.filter((item) => {
    if (item.status !== "pending") return false;
    if (item.staffId) return item.staffId === employeeId;
    if (!permissions.confirmRequests) return false;
    const wanted = item.serviceIds ?? [item.serviceId];
    return (
      wanted.length > 0 && wanted.every((id) => ownServiceIds.includes(id))
    );
  });
};

/**
 * Whether the employee may move this one: their own confirmed appointment, or
 * a request asked of them where they answer requests at all. One booked as
 * "first available" is nobody's yet, so its time is not theirs to change.
 */
export const mayMoveAsStaff = (
  appointment: Pick<Appointment, "status" | "staffId">,
  employeeId: string,
  permissions: StaffPermissions,
) =>
  permissions.cancelMove &&
  appointment.staffId === employeeId &&
  (appointment.status === "confirmed" ||
    (appointment.status === "pending" && handlesRequests(permissions)));

/** A colleague's appointment as another employee may see it. */
export type ColleagueBlock = {
  id: string;
  staffId: string;
  startTime: string;
  endTime: string;
  /** Empty unless the salon shows full details. */
  clientName: string;
  serviceIds: string[];
};

/**
 * Colleagues' appointments for the Tim tab: nothing, bare intervals, or the
 * client's name and services. Never a phone, an email or a note.
 */
export const colleagueBlocks = (
  appointments: Appointment[],
  ownId: string,
  mode: TeamCalendar,
): ColleagueBlock[] => {
  if (mode === "none") return [];
  return appointments
    .filter((item) => item.staffId && item.staffId !== ownId)
    .map((item) => ({
      id: item.id,
      staffId: item.staffId as string,
      startTime: item.startTime,
      endTime: item.endTime,
      clientName: mode === "full" ? item.clientName : "",
      serviceIds:
        mode === "full" ? (item.serviceIds ?? [item.serviceId]) : [],
    }));
};
