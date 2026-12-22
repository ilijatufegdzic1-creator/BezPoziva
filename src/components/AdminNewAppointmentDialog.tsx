"use client";

import { useMemo, useRef, useState } from "react";
import type { NewAppointmentInput } from "@/app/admin/actions/appointments";
import {
  type Appointment,
  type Service,
  BOOKING_FIELD_LIMITS,
  MAX_APPOINTMENT_DURATION,
  MIN_APPOINTMENT_DURATION,
  combinedDuration,
  formatTime,
  toDateKey,
  weekdayInSalon,
  dayBreaks,
} from "@/lib/booking";
import {
  type StaffSchedule,
  awayOn,
  formatGap,
  minutesToTime,
  timeToMinutes,
} from "@/lib/day-grid";
import {
  type CalendarDayState,
  type CalendarRange,
  weekRange,
} from "@/lib/calendar-range";
import type { StaffColorFor } from "@/lib/staff-colors";
import { useSalonNow } from "@/lib/use-salon-now";
import { AdminCalendarPicker } from "@/components/AdminCalendarPicker";
import { Dialog } from "@/components/Dialog";
import { TimeField } from "@/components/TimeField";

type EmployeeRef = { id: string; name: string };

/** A client the salon already knows, offered while a name is typed. */
export type ClientSuggestion = { name: string; phone: string; email: string };

/** A start is suggested only where at least this much time is free. */
const SUGGEST_MIN_FREE = 15;

export type NewAppointmentResult =
  | { ok: true }
  | { ok: false; error: string; conflict?: boolean };

const DAY_MINUTES = 24 * 60;

const CHIP_ON = "border-accent bg-accent-muted/20 text-foreground";
const CHIP_OFF =
  "border-accent-muted/40 text-muted hover:bg-accent-muted/20 hover:text-foreground";
const FIELD =
  "w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/60 focus:border-accent sm:text-sm";
const LABEL = "mb-1.5 block text-sm text-muted";
const STEP_BUTTON =
  "inline-flex h-11 min-w-10 shrink-0 items-center justify-center rounded-xl border border-accent-muted/40 px-2 text-sm tabular-nums text-muted transition hover:bg-accent-muted/20 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40";

const WARN = "var(--warning)";

const parseMinutes = (raw: string) => {
  const value = Number.parseInt(raw, 10);
  return Number.isInteger(value) &&
    String(value) === raw.trim() &&
    value >= MIN_APPOINTMENT_DURATION &&
    value <= MAX_APPOINTMENT_DURATION &&
    value % 5 === 0
    ? value
    : null;
};

/** "09:40" from a time field, or null when it is empty or off the 5-minute grid. */
const parseStart = (raw: string) => {
  if (!/^\d{2}:\d{2}$/.test(raw)) return null;
  const minutes = timeToMinutes(raw);
  return Number.isFinite(minutes) && minutes >= 0 && minutes < DAY_MINUTES && minutes % 5 === 0
    ? minutes
    : null;
};

const workingRange = (schedule: StaffSchedule, staffId: string, dateKey: string) => {
  if (awayOn(schedule, staffId, dateKey)) return null;
  const day = schedule.hoursByEmployee[staffId]?.find(
    (item) => item.day === weekdayInSalon(dateKey),
  );
  if (!day?.enabled) return null;
  const start = timeToMinutes(day.start);
  const end = timeToMinutes(day.end);
  return start < end ? { start, end } : null;
};

/** The employee's pauses that day (own and the salon's), in minutes. */
const pauseRanges = (schedule: StaffSchedule, staffId: string, dateKey: string) => {
  const day = schedule.hoursByEmployee[staffId]?.find(
    (item) => item.day === weekdayInSalon(dateKey),
  );
  if (!day?.enabled || awayOn(schedule, staffId, dateKey)) return [];
  return dayBreaks(day).map((pause) => ({
    start: timeToMinutes(pause.start),
    end: timeToMinutes(pause.end),
  }));
};

/** An appointment's minutes on `dateKey` (salon time), or null on another day. */
const rangeOn = (item: Appointment, dateKey: string) => {
  const startDate = new Date(item.startTime);
  if (toDateKey(startDate) !== dateKey) return null;
  const start = timeToMinutes(formatTime(startDate));
  const length = Math.round(
    (new Date(item.endTime).getTime() - startDate.getTime()) / 60000,
  );
  return { start, end: Math.min(DAY_MINUTES, start + Math.max(0, length)) };
};

/**
 * Every free stretch in the employee's working hours that day, however short
 * (at least five minutes). On today only what is still ahead.
 */
const freeStretches = (
  working: { start: number; end: number },
  booked: Array<{ start: number; end: number }>,
  from: number,
) => {
  const gaps: Array<{ start: number; end: number }> = [];
  let cursor = Math.max(working.start, from);
  for (const block of [...booked].sort((a, b) => a.start - b.start)) {
    if (block.start > cursor) {
      gaps.push({ start: cursor, end: Math.min(block.start, working.end) });
    }
    cursor = Math.max(cursor, block.end);
    if (cursor >= working.end) break;
  }
  if (cursor < working.end) gaps.push({ start: cursor, end: working.end });
  return gaps.filter((gap) => gap.end - gap.start >= 5);
};

/**
 * Writes in an appointment that did not come through online booking: a
 * walk-in or a phone call. It is confirmed at once. The day starts as the one
 * open in the calendar and can be changed at the top; the time and the
 * employee come along too when it was opened from a free stretch. Overlaps
 * and time outside working hours are allowed after a warning, as when moving
 * an appointment.
 */
export function AdminNewAppointmentDialog({
  initialDate,
  initialStart,
  initialStaffId,
  employees,
  services,
  employeeServices,
  schedule,
  appointments,
  dayState,
  onNeedDays,
  colorFor,
  onSave,
  onClose,
  onSearchClients,
  allowOverlap = true,
}: {
  initialDate: string;
  initialStart: number | null;
  initialStaffId: string | null;
  employees: EmployeeRef[];
  services: Service[];
  employeeServices: Array<{ employeeId: string; serviceId: string }>;
  schedule: StaffSchedule;
  /** What is already booked: counts per day, free time and the overlap warning. */
  appointments: Appointment[];
  /**
   * Whether `appointments` holds a day already. Left out where every day on
   * offer was loaded with the page.
   */
  dayState?: (dateKey: string) => CalendarDayState;
  /** Days about to be shown, to be read if they are not here yet. */
  onNeedDays?: (days: CalendarRange) => void;
  colorFor: StaffColorFor;
  onSave: (input: NewAppointmentInput) => Promise<NewAppointmentResult>;
  onClose: () => void;
  /**
   * Looks up clients by what is typed into the name. Left out where the
   * list of clients is not for the one writing (an employee's own page).
   */
  onSearchClients?: (query: string) => Promise<ClientSuggestion[]>;
  /**
   * False where writing over another appointment or outside working hours is
   * not on offer at all (an employee writing in their own appointment).
   */
  allowOverlap?: boolean;
}) {
  const now = useSalonNow();
  const [today] = useState(now.dateKey);
  const [date, setDate] = useState(initialDate < today ? today : initialDate);
  const nowMinutes = date === now.dateKey ? now.minutes : null;
  const [staffId, setStaffId] = useState(
    initialStaffId && employees.some((item) => item.id === initialStaffId)
      ? initialStaffId
      : employees.length === 1
        ? (employees[0]?.id ?? "")
        : "",
  );
  /** The employee's working hours and free stretches on a day. */
  const freeOn = (day: string, staff: string) => {
    const working = schedule.closedDays.includes(day)
      ? null
      : workingRange(schedule, staff, day);
    if (!working) return { working: null, gaps: [] };
    const booked = appointments
      .filter((item) => item.staffId === staff)
      .map((item) => rangeOn(item, day))
      .filter((item): item is { start: number; end: number } => Boolean(item));
    // On today the list starts at the next five minutes.
    const from = day === now.dateKey ? Math.ceil(now.minutes / 5) * 5 : 0;
    return {
      working,
      gaps: freeStretches(
        working,
        [...booked, ...pauseRanges(schedule, staff, day)],
        from,
      ),
    };
  };
  /**
   * The start suggested for a day while nobody has set one: the employee's
   * first free stretch that the appointment fits in. With no employee or no
   * free time it is now on today, otherwise the start of work (9:00 without).
   */
  const suggestedStart = (
    day: string,
    staff: string,
    needed = SUGGEST_MIN_FREE,
  ) => {
    if (staff) {
      const { gaps } = freeOn(day, staff);
      const fits =
        gaps.find((gap) => gap.end - gap.start >= needed) ??
        gaps.find((gap) => gap.end - gap.start >= SUGGEST_MIN_FREE);
      if (fits) return minutesToTime(fits.start);
    }
    if (day === now.dateKey) return minutesToTime(Math.floor(now.minutes / 5) * 5);
    const working = staff ? workingRange(schedule, staff, day) : null;
    return minutesToTime(working?.start ?? 9 * 60);
  };
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [startText, setStartText] = useState(() =>
    initialStart !== null ? minutesToTime(initialStart) : suggestedStart(date, staffId),
  );
  /** Set once a time was typed or picked: changing the day keeps it then. */
  const [startTouched, setStartTouched] = useState(initialStart !== null);
  // Until the day's appointments are here nothing may be read as free.
  const state = dayState?.(date) ?? "ready";
  const [minutesText, setMinutesText] = useState("");
  const [minutesTouched, setMinutesTouched] = useState(false);
  const [clientName, setClientName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  /** The server found a clash the calendar did not show (a pending booking). */
  const [serverConflict, setServerConflict] = useState("");

  const offered = useMemo(() => {
    if (!staffId) return [] as Service[];
    const ids = new Set(
      employeeServices
        .filter((item) => item.employeeId === staffId)
        .map((item) => item.serviceId),
    );
    return services.filter((item) => ids.has(item.id));
  }, [employeeServices, services, staffId]);

  const chosen = serviceIds
    .map((id) => services.find((item) => item.id === id))
    .filter((item): item is Service => Boolean(item));
  const serviceMinutes = combinedDuration(chosen);
  const shownMinutesText =
    minutesTouched || serviceMinutes === 0 ? minutesText : String(serviceMinutes);
  const minutes = parseMinutes(shownMinutesText);
  const start = parseStart(startText);
  const end = start !== null && minutes !== null ? start + minutes : null;

  const edited = () => {
    setError("");
    setServerConflict("");
  };

  /** How long the appointment is taken to be when a start is suggested. */
  const neededFor = (ids: string[]) =>
    minutesTouched && minutes !== null
      ? minutes
      : combinedDuration(
          ids
            .map((id) => services.find((item) => item.id === id))
            .filter((item): item is Service => Boolean(item)),
        ) || SUGGEST_MIN_FREE;

  const pickStaff = (id: string) => {
    setStaffId(id);
    // Keep only what the new person also does.
    const ids = new Set(
      employeeServices.filter((item) => item.employeeId === id).map((item) => item.serviceId),
    );
    const kept = serviceIds.filter((serviceId) => ids.has(serviceId));
    setServiceIds(kept);
    if (!startTouched) setStartText(suggestedStart(date, id, neededFor(kept)));
    edited();
  };

  /** −15 / +15 on the start, kept inside the day. */
  const stepStart = (delta: number) => {
    if (start === null) return;
    const next = Math.min(DAY_MINUTES - 5, Math.max(0, start + delta));
    setStartText(minutesToTime(next));
    setStartTouched(true);
    edited();
  };

  /** −5 / +5 on the length, from what is shown (the service's length before a change). */
  const stepMinutes = (delta: number) => {
    const base = minutes ?? (serviceMinutes || 30);
    const snapped =
      delta > 0 ? Math.floor(base / 5) * 5 + delta : Math.ceil(base / 5) * 5 + delta;
    setMinutesText(
      String(Math.min(MAX_APPOINTMENT_DURATION, Math.max(MIN_APPOINTMENT_DURATION, snapped))),
    );
    setMinutesTouched(true);
    edited();
  };

  // The start suggested before the day arrived did not know what is booked.
  const [seenState, setSeenState] = useState(state);
  if (seenState !== state) {
    setSeenState(state);
    if (state === "ready" && !startTouched) {
      setStartText(suggestedStart(date, staffId, neededFor(serviceIds)));
    }
  }

  const pickDay = (day: string) => {
    onNeedDays?.(weekRange(day));
    setDate(day);
    if (!startTouched) {
      setStartText(suggestedStart(day, staffId, neededFor(serviceIds)));
    }
    edited();
  };

  /** Appointments per day, of the chosen employee (everyone's before a pick). */
  const counts = useMemo(() => {
    const next = new Map<string, number>();
    for (const item of appointments) {
      if (staffId && item.staffId !== staffId) continue;
      const key = toDateKey(new Date(item.startTime));
      next.set(key, (next.get(key) ?? 0) + 1);
    }
    return next;
  }, [appointments, staffId]);

  const closed = schedule.closedDays.includes(date);

  const toggleService = (id: string) => {
    const next = serviceIds.includes(id)
      ? serviceIds.filter((item) => item !== id)
      : [...serviceIds, id];
    setServiceIds(next);
    // A longer appointment may no longer fit where the start was suggested.
    if (!startTouched) {
      setStartText(suggestedStart(date, staffId, neededFor(next)));
    }
    edited();
  };

  /** The chosen employee's free time that day, listed under the start field. */
  const free = useMemo(() => {
    if (!staffId || state !== "ready") return null;
    const working = closed ? null : workingRange(schedule, staffId, date);
    if (!working) return { working: null, gaps: [] };
    const booked = appointments
      .filter((item) => item.staffId === staffId)
      .map((item) => rangeOn(item, date))
      .filter((item): item is { start: number; end: number } => Boolean(item));
    // On today the list starts at the next five minutes.
    const from = nowMinutes === null ? 0 : Math.ceil(nowMinutes / 5) * 5;
    const pauses = pauseRanges(schedule, staffId, date);
    return { working, gaps: freeStretches(working, [...booked, ...pauses], from) };
  }, [appointments, closed, date, nowMinutes, schedule, staffId, state]);

  // Clients the salon knows, looked up a moment after the typing stops.
  const [suggestions, setSuggestions] = useState<ClientSuggestion[]>([]);
  const searchSeq = useRef(0);
  const searchTimer = useRef<number | null>(null);
  const lookUpClients = (typed: string) => {
    if (!onSearchClients) return;
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
    const seq = ++searchSeq.current;
    if (typed.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    searchTimer.current = window.setTimeout(() => {
      onSearchClients(typed)
        .then((found) => {
          if (seq === searchSeq.current) setSuggestions(found);
        })
        // Typing goes on without suggestions.
        .catch(() => {});
    }, 250);
  };
  const pickClient = (client: ClientSuggestion) => {
    searchSeq.current += 1;
    setSuggestions([]);
    setClientName(client.name);
    setPhone(client.phone);
    setEmail(client.email);
    setError("");
  };

  // The same checks the server makes, against what the calendar holds.
  const warning = useMemo(() => {
    if (!staffId || closed || start === null || end === null) return "";
    const parts: string[] = [];
    const working = workingRange(schedule, staffId, date);
    const name = employees.find((item) => item.id === staffId)?.name ?? "";
    if (!working) {
      parts.push(
        awayOn(schedule, staffId, date)
          ? `${name} je na odmoru ovog dana.`
          : `${name} ne radi ovog dana.`,
      );
    } else if (start < working.start || end > working.end) {
      parts.push(
        `Van radnog vremena (${minutesToTime(working.start)}–${minutesToTime(working.end)}).`,
      );
    }
    for (const pause of pauseRanges(schedule, staffId, date)) {
      if (start < pause.end && end > pause.start) {
        parts.push(
          `U pauzi (${minutesToTime(pause.start)}–${minutesToTime(pause.end)}).`,
        );
      }
    }
    const clashes = appointments
      .filter(
        (item) =>
          item.staffId === staffId && toDateKey(new Date(item.startTime)) === date,
      )
      .map((item) => {
        const from = timeToMinutes(formatTime(new Date(item.startTime)));
        const to = from + Math.round(
          (new Date(item.endTime).getTime() - new Date(item.startTime).getTime()) / 60000,
        );
        const shared = Math.min(end, to) - Math.max(start, from);
        return shared > 0 ? `${item.clientName} (${shared} min)` : "";
      })
      .filter(Boolean);
    if (clashes.length > 0) parts.push(`Preklapa se sa: ${clashes.join(", ")}.`);
    return parts.join(" ");
  }, [appointments, closed, date, employees, end, schedule, staffId, start]);

  const shownWarning = serverConflict || warning;
  const past = nowMinutes !== null && start !== null && end !== null && end <= nowMinutes;

  let blocker = "";
  if (closed) blocker = "Salon ne radi ovog dana.";
  else if (state === "loading") blocker = "Učitavam termine za taj dan…";
  else if (state === "failed") {
    blocker = "Termini za taj dan nisu učitani. Izaberite dan ponovo.";
  }
  else if (!staffId) blocker = "Izaberite zaposlenog.";
  else if (offered.length === 0) blocker = "Ovaj zaposleni nema dodeljene usluge.";
  else if (chosen.length === 0) blocker = "Izaberite uslugu.";
  else if (start === null) blocker = "Upišite početak (u koracima od 5 minuta).";
  else if (minutes === null) blocker = "Trajanje: od 15 do 480 minuta, u koracima od 5.";
  else if (end !== null && end > DAY_MINUTES) blocker = "Termin mora da se završi istog dana.";
  else if (!clientName.trim()) blocker = "Upišite ime klijenta.";

  /** The warning can be overridden: "Upiši svejedno". */
  const override = allowOverlap && Boolean(shownWarning);
  const canSave = !blocker && !saving && (allowOverlap || !shownWarning);

  const handleSave = async () => {
    if (!canSave || start === null || minutes === null) return;
    setSaving(true);
    setError("");
    const result = await onSave({
      date,
      staffId,
      serviceIds,
      slot: minutesToTime(start),
      minutes,
      clientName,
      phone,
      email,
      note,
      force: override,
    });
    if (!result.ok) {
      setSaving(false);
      if (result.conflict) setServerConflict(result.error);
      else setError(result.error);
      return;
    }
    onClose();
  };

  const showStaffPicker = employees.length > 1;

  return (
    <Dialog
      onClose={onClose}
      labelledBy="new-appointment-title"
      allowEscape={!saving}
      backdropClassName="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 p-2 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] sm:p-4 sm:pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-4"
      className="animate-modal-panel flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-accent-muted/30 bg-surface text-foreground shadow-2xl"
    >
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-accent-muted/20 px-5 py-3">
        <h3
          id="new-appointment-title"
          className="min-w-0 self-center text-lg font-semibold leading-tight"
        >
          Novi termin
        </h3>
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Zatvori"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-accent-muted/40 text-muted transition hover:bg-accent-muted/20 hover:text-foreground disabled:opacity-40"
        >
          <svg
            aria-hidden
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="size-4"
          >
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </header>

      <section
        aria-label="Dan"
        className="@container/cal shrink-0 border-b border-accent-muted/20 px-5 py-3"
      >
        <AdminCalendarPicker
          today={today}
          selectedDate={date}
          minDate={today}
          counts={counts}
          wideMonth={false}
          onSelect={pickDay}
          onShowDays={onNeedDays}
        />
      </section>

      <form
        id="new-appointment-form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSave();
        }}
        className="grid min-h-0 flex-1 gap-5 overflow-y-auto overscroll-contain px-5 py-4"
      >
        {showStaffPicker ? (
          <fieldset>
            <legend className={LABEL}>Zaposleni</legend>
            <div className="flex flex-wrap gap-1.5">
              {employees.map((employee) => (
                <button
                  key={employee.id}
                  type="button"
                  onClick={() => pickStaff(employee.id)}
                  aria-pressed={staffId === employee.id}
                  className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${
                    staffId === employee.id ? CHIP_ON : CHIP_OFF
                  }`}
                >
                  <span
                    aria-hidden
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: colorFor(employee.id) }}
                  />
                  <span className="truncate">{employee.name}</span>
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        {staffId ? (
          <fieldset>
            <legend className={LABEL}>Usluga</legend>
            {offered.length === 0 ? (
              <p className="text-sm text-muted">
                Ovaj zaposleni nema dodeljene usluge. Dodelite ih u podešavanjima.
              </p>
            ) : (
              <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                {offered.map((service) => {
                  const on = serviceIds.includes(service.id);
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => toggleService(service.id)}
                      aria-pressed={on}
                      className={`max-w-full rounded-full border px-3 py-1.5 text-left text-sm transition ${
                        on ? CHIP_ON : CHIP_OFF
                      }`}
                    >
                      <span className="truncate">{service.name}</span>{" "}
                      <span className="text-xs tabular-nums text-muted">
                        {service.duration} min
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </fieldset>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="new-appointment-start" className={LABEL}>
              Početak
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepStart(-15)}
                disabled={start === null || start <= 0}
                aria-label="Početak 15 minuta ranije"
                className={STEP_BUTTON}
              >
                −15
              </button>
              <TimeField
                id="new-appointment-start"
                label="Početak"
                value={startText}
                onChange={(value) => {
                  setStartText(value);
                  setStartTouched(true);
                  edited();
                }}
                className="h-11 min-w-0 flex-1 !rounded-xl text-base"
              />
              <button
                type="button"
                onClick={() => stepStart(15)}
                disabled={start === null || start >= DAY_MINUTES - 5}
                aria-label="Početak 15 minuta kasnije"
                className={STEP_BUTTON}
              >
                +15
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="new-appointment-minutes" className={LABEL}>
              Trajanje (min)
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepMinutes(-5)}
                disabled={minutes !== null && minutes <= MIN_APPOINTMENT_DURATION}
                aria-label="Skrati trajanje za 5 minuta"
                className={STEP_BUTTON}
              >
                −5
              </button>
              <input
                id="new-appointment-minutes"
                type="number"
                inputMode="numeric"
                min={MIN_APPOINTMENT_DURATION}
                max={MAX_APPOINTMENT_DURATION}
                step={5}
                placeholder={serviceMinutes ? String(serviceMinutes) : "30"}
                value={shownMinutesText}
                onChange={(event) => {
                  setMinutesText(event.target.value);
                  setMinutesTouched(true);
                  edited();
                }}
                className={`${FIELD} px-1 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
              />
              <button
                type="button"
                onClick={() => stepMinutes(5)}
                disabled={minutes !== null && minutes >= MAX_APPOINTMENT_DURATION}
                aria-label="Produži trajanje za 5 minuta"
                className={STEP_BUTTON}
              >
                +5
              </button>
            </div>
          </div>
          <p className="sm:col-span-2 -mt-1 text-xs text-muted">
            {end !== null && end <= DAY_MINUTES && start !== null
              ? `${minutesToTime(start)}–${minutesToTime(end)}`
              : " "}
            {minutesTouched && serviceMinutes > 0 && minutes !== serviceMinutes ? (
              <button
                type="button"
                onClick={() => {
                  setMinutesTouched(false);
                  edited();
                }}
                className="ml-2 transition hover:text-accent-text"
              >
                · Usluga traje {serviceMinutes} min, vrati
              </button>
            ) : null}
          </p>
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm text-muted">Slobodno tog dana</p>
            {!free ? (
              <p className="text-xs text-muted">
                Izaberite zaposlenog da vidite slobodne termine.
              </p>
            ) : !free.working ? (
              <p className="text-xs text-muted">
                {closed
                  ? "Salon ne radi ovog dana."
                  : awayOn(schedule, staffId, date)
                    ? "Na odmoru ovog dana."
                    : "Ne radi ovog dana."}
              </p>
            ) : free.gaps.length === 0 ? (
              <p className="text-xs text-muted">
                {nowMinutes !== null
                  ? "Nema više slobodnog vremena danas."
                  : "Nema slobodnog vremena ovog dana."}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {free.gaps.map((gap) => {
                  const on = start !== null && start >= gap.start && start < gap.end;
                  return (
                    <button
                      key={gap.start}
                      type="button"
                      onClick={() => {
                        setStartText(minutesToTime(gap.start));
                        setStartTouched(true);
                        edited();
                      }}
                      aria-pressed={on}
                      aria-label={`Početak u ${minutesToTime(gap.start)}, slobodno do ${minutesToTime(gap.end)}`}
                      className={`rounded-full border px-3 py-1.5 text-sm tabular-nums transition ${
                        on ? CHIP_ON : CHIP_OFF
                      }`}
                    >
                      {minutesToTime(gap.start)}–{minutesToTime(gap.end)}{" "}
                      <span className="text-xs text-muted">
                        {formatGap(gap.end - gap.start)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-3">
          <div>
            <label htmlFor="new-appointment-name" className={LABEL}>
              Ime klijenta
            </label>
            <input
              id="new-appointment-name"
              type="text"
              autoComplete="off"
              required
              maxLength={BOOKING_FIELD_LIMITS.clientName}
              value={clientName}
              onChange={(event) => {
                setClientName(event.target.value);
                setError("");
                lookUpClients(event.target.value);
              }}
              className={FIELD}
            />
            {suggestions.length > 0 ? (
              <ul
                aria-label="Postojeći klijenti"
                className="mt-1.5 overflow-hidden rounded-xl border border-accent-muted/30 bg-background"
              >
                {suggestions.map((client) => (
                  <li
                    key={client.phone}
                    className="border-t border-accent-muted/20 first:border-t-0"
                  >
                    <button
                      type="button"
                      onClick={() => pickClient(client)}
                      className="flex w-full items-baseline justify-between gap-3 px-3 py-2.5 text-left text-sm transition hover:bg-accent-muted/15"
                    >
                      <span className="min-w-0 truncate font-medium">
                        {client.name}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {client.phone}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-appointment-phone" className={LABEL}>
                Telefon <span className="text-muted/70">(nije obavezno)</span>
              </label>
              <input
                id="new-appointment-phone"
                type="tel"
                autoComplete="off"
                maxLength={BOOKING_FIELD_LIMITS.phone}
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setError("");
                }}
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="new-appointment-email" className={LABEL}>
                Email <span className="text-muted/70">(nije obavezno)</span>
              </label>
              <input
                id="new-appointment-email"
                type="email"
                autoComplete="off"
                maxLength={BOOKING_FIELD_LIMITS.email}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                }}
                className={FIELD}
              />
            </div>
          </div>
          {email.trim() ? (
            <p className="-mt-1 text-xs text-muted">
              Klijent dobija potvrdu i podsetnik na ovaj email.
            </p>
          ) : null}
          <div>
            <label htmlFor="new-appointment-note" className={LABEL}>
              Napomena <span className="text-muted/70">(nije obavezno)</span>
            </label>
            <textarea
              id="new-appointment-note"
              rows={2}
              maxLength={BOOKING_FIELD_LIMITS.note}
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                setError("");
              }}
              className={`${FIELD} resize-none`}
            />
          </div>
        </div>
      </form>

      <footer className="shrink-0 border-t border-accent-muted/20 px-5 py-3">
        {error ? (
          <p role="alert" className="mb-2 text-sm text-danger">
            {error}
          </p>
        ) : shownWarning ? (
          <p role="status" className="mb-2 flex items-start gap-2 text-sm leading-5">
            <span
              aria-hidden
              className="mt-1.5 size-2 shrink-0 rounded-full"
              style={{ backgroundColor: WARN }}
            />
            <span>{shownWarning}</span>
          </p>
        ) : blocker ? (
          <p className="mb-2 text-sm text-muted">{blocker}</p>
        ) : past ? (
          <p className="mb-2 text-sm text-muted">
            Ovo vreme je već prošlo, termin će svejedno biti upisan.
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-11 rounded-full border border-accent-muted/30 px-4 text-sm transition hover:border-accent disabled:opacity-40"
          >
            Odustani
          </button>
          <button
            type="submit"
            form="new-appointment-form"
            disabled={!canSave}
            className={`h-11 rounded-full px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
              override
                ? "border-2 text-foreground hover:brightness-110"
                : "bg-accent text-on-accent hover:bg-accent-hover"
            }`}
            style={
              override
                ? {
                    borderColor: WARN,
                    backgroundColor: `color-mix(in srgb, ${WARN} 22%, transparent)`,
                  }
                : undefined
            }
          >
            {saving ? (
              <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : override ? (
              "Upiši svejedno"
            ) : (
              "Upiši termin"
            )}
          </button>
        </div>
      </footer>
    </Dialog>
  );
}
