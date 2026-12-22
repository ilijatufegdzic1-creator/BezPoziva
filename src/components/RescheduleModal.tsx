"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
  RescheduleDayResult,
  RescheduleOptions,
} from "@/app/admin/actions/appointments";
import {
  type Appointment,
  type Service,
  MAX_APPOINTMENT_DURATION,
  MIN_APPOINTMENT_DURATION,
  appointmentDurationMinutes,
  appointmentServiceLabel,
  formatTime,
  serviceDurationFor,
  toDateKey,
} from "@/lib/booking";
import {
  type GridColumn,
  UNASSIGNED_COLUMN_ID,
  buildDayGrid,
  formatGap,
  minutesToTime,
  placeInGrid,
  snapPick,
  timeToMinutes,
} from "@/lib/day-grid";
import { errorText } from "@/lib/error-text";
import { staffColorResolver } from "@/lib/staff-colors";
import { useSalonNow } from "@/lib/use-salon-now";
import { AdminCalendarPicker, dayTitle } from "@/components/AdminCalendarPicker";
import { AdminDayGrid, type GridPick } from "@/components/AdminDayGrid";
import { Dialog } from "@/components/Dialog";

type DayData = Extract<RescheduleDayResult, { ok: true }>["day"];

type RescheduleModalProps = {
  appointment: Appointment;
  services: Service[];
  onLoadDay: (appointmentId: string, dateKey: string) => Promise<RescheduleDayResult>;
  onConfirm: (
    dateKey: string,
    slot: string,
    options: RescheduleOptions,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onClose: () => void;
  /**
   * False where a move onto another appointment or outside working hours is
   * not on offer at all (an employee moving their own appointment).
   */
  allowOverlap?: boolean;
};

const DAY_MINUTES = 24 * 60;
/** Taller than on the appointments page: a tap has to land within minutes. */
const PICKER_SCALE = 1.5;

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

const clampStart = (minutes: number) =>
  Math.max(0, Math.min(DAY_MINUTES - 5, Math.round(minutes / 5) * 5));

const STEP_BUTTON =
  "inline-flex h-10 min-w-9 items-center justify-center rounded-lg border border-accent-muted/40 px-2 text-sm tabular-nums transition hover:bg-accent-muted/20 disabled:cursor-not-allowed disabled:opacity-40";
const FIELD =
  "h-10 rounded-lg border border-accent-muted/40 bg-background text-center text-sm tabular-nums";

const TONE_COLOR: Record<GridPick["tone"], string> = {
  free: "var(--accent)",
  warn: "var(--warning)",
  blocked: "var(--danger)",
};

/**
 * Moves an appointment: pick the day, then drag it along the day's schedule,
 * tap where it should start, or nudge it by five minutes. The schedule shows
 * everything else booked with the people who could take it, so it is plain
 * how far it can go and what it would run into. Putting it over another
 * appointment or outside working hours is allowed, after a warning.
 */
export function RescheduleModal({
  appointment,
  services,
  onLoadDay,
  onConfirm,
  onClose,
  allowOverlap = true,
}: RescheduleModalProps) {
  const now = useSalonNow();
  const original = useMemo(() => {
    const startDate = new Date(appointment.startTime);
    return {
      date: toDateKey(startDate),
      start: timeToMinutes(formatTime(startDate)),
      minutes: appointmentDurationMinutes(appointment.startTime, appointment.endTime),
    };
  }, [appointment.startTime, appointment.endTime]);
  const serviceMinutes = serviceDurationFor(services, appointment);
  const initialMinutes = original.minutes || serviceMinutes || MIN_APPOINTMENT_DURATION;

  const [today] = useState(now.dateKey);
  const [selectedDate, setSelectedDate] = useState(
    original.date >= today ? original.date : today,
  );
  const [start, setStart] = useState(clampStart(original.start));
  const [minutesText, setMinutesText] = useState(String(initialMinutes));
  const [days, setDays] = useState<Record<string, DayData>>({});
  const [loadError, setLoadError] = useState<{ date: string; text: string } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // While the length field holds something invalid, keep the last valid value
  // so the block on the schedule does not jump about mid-typing.
  const typedMinutes = parseMinutes(minutesText);
  const [minutes, setMinutes] = useState(initialMinutes);
  if (typedMinutes !== null && typedMinutes !== minutes) setMinutes(typedMinutes);
  const minutesInvalid = typedMinutes === null;

  const stepMinutes = (delta: number) => {
    const next =
      delta > 0 ? Math.floor(minutes / 5) * 5 + delta : Math.ceil(minutes / 5) * 5 + delta;
    setMinutesText(
      String(Math.min(MAX_APPOINTMENT_DURATION, Math.max(MIN_APPOINTMENT_DURATION, next))),
    );
    setSaveError("");
  };

  const day = days[selectedDate];
  const failed = loadError?.date === selectedDate ? loadError.text : "";
  const appointmentId = appointment.id;

  useEffect(() => {
    if (day) return;
    let cancelled = false;
    void onLoadDay(appointmentId, selectedDate)
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setLoadError({ date: selectedDate, text: result.error });
          return;
        }
        setLoadError(null);
        setDays((current) => ({ ...current, [selectedDate]: result.day }));
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError({
          date: selectedDate,
          text: errorText(error, "Greška pri učitavanju dana."),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [appointmentId, day, onLoadDay, selectedDate]);

  const end = start + minutes;
  const closed = Boolean(day?.schedule.closedDays.includes(selectedDate));
  const grid = useMemo(
    () =>
      day && !closed
        ? buildDayGrid({
            dateKey: selectedDate,
            appointments: day.appointments,
            employees: day.employees,
            schedule: day.schedule,
            pad: 60,
            cover: { start, end: Math.min(DAY_MINUTES, end) },
          })
        : null,
    [closed, day, end, selectedDate, start],
  );
  const colorFor = useMemo(
    () => staffColorResolver((day?.staffOrder ?? []).map((id) => ({ id }))),
    [day],
  );
  const people = grid?.columns.filter((item) => item.id !== UNASSIGNED_COLUMN_ID) ?? [];

  const past =
    selectedDate < now.dateKey ||
    (selectedDate === now.dateKey && start <= now.minutes);
  const unchanged =
    selectedDate === original.date &&
    start === original.start &&
    minutes === original.minutes;

  const placement = useMemo(
    () => (grid ? placeInGrid(grid, { start, end }) : null),
    [grid, start, end],
  );

  let tone: GridPick["tone"] = "free";
  let status = "";
  if (failed) {
    tone = "blocked";
    status = failed;
  } else if (!day) {
    status = "Učitavanje dana…";
  } else if (closed) {
    tone = "blocked";
    status = "Salon ne radi ovog dana.";
  } else if (!grid || !placement || people.length === 0) {
    tone = "blocked";
    status = "Niko od zaposlenih ne radi ovu uslugu.";
  } else if (past) {
    tone = "blocked";
    status = "To vreme je već prošlo.";
  } else if (end > DAY_MINUTES) {
    tone = "blocked";
    status = "Termin mora da se završi istog dana.";
  } else if (placement.sameStart) {
    tone = "blocked";
    status = "Već postoji termin sa istim početkom. Pomerite početak za 5 minuta.";
  } else if (placement.overlaps.length > 0 || placement.offHours) {
    // With several people shown, the warning is about the one it suits best.
    const several = people.length > 1;
    const clashes = placement.overlaps
      .map((item) => `${item.appointment.clientName} (${item.minutes} min)`)
      .join(", ");
    const parts: string[] = [];
    if (placement.offHours) {
      parts.push(
        several
          ? "Niko ne radi u to vreme."
          : placement.working
            ? `Van radnog vremena (${minutesToTime(placement.working.start)}–${minutesToTime(placement.working.end)}).`
            : people[0]?.timeOff
              ? "Na odmoru ovog dana."
              : "Ne radi ovog dana.",
      );
    }
    if (clashes && !(several && placement.offHours)) {
      parts.push(
        !several
          ? `Preklapa se sa: ${clashes}.`
          : placement.columnName
            ? `Niko nije slobodan. Najmanje preklapanje ima ${placement.columnName}: ${clashes}.`
            : `Niko nije slobodan. Preklapa se sa: ${clashes}.`,
      );
    }
    tone = "warn";
    status = parts.join(" ");
  } else {
    status =
      people.length > 1
        ? `Slobodno: ${placement.free.join(", ")}.`
        : placement.roomAfter && placement.roomAfter > 0
          ? `Slobodno. Posle ostaje još ${formatGap(placement.roomAfter)}.`
          : "Slobodno, bez pauze posle.";
  }

  if (!allowOverlap && tone === "warn") tone = "blocked";

  const ready = Boolean(day) && !failed;
  const canSave = ready && tone !== "blocked" && !minutesInvalid && !unchanged && !saving;

  const scrollerRef = useRef<HTMLDivElement>(null);

  // The schedule grows by whole hours when the appointment is taken past its
  // edge. Hours added or dropped above would push everything on screen away
  // from the finger, so the scroll position moves with them.
  const gridStart = grid?.start ?? null;
  const shownStart = useRef<{ date: string; start: number } | null>(null);
  useLayoutEffect(() => {
    const previous = shownStart.current;
    shownStart.current =
      gridStart === null ? null : { date: selectedDate, start: gridStart };
    if (
      previous &&
      gridStart !== null &&
      previous.date === selectedDate &&
      previous.start !== gridStart &&
      scrollerRef.current
    ) {
      scrollerRef.current.scrollTop += (previous.start - gridStart) * PICKER_SCALE;
    }
  }, [gridStart, selectedDate]);

  // Bring the placed appointment into view: centred when a day opens, and
  // just far enough when it is moved past the edge of what is showing. A drag
  // scrolls the schedule itself.
  const dragging = useRef(false);
  const centredFor = useRef<string | null>(null);
  const hasGrid = Boolean(grid);
  useEffect(() => {
    if (!hasGrid || dragging.current) return;
    const ghost = scrollerRef.current?.querySelector("[data-pick-ghost]");
    if (!ghost) return;
    const first = centredFor.current !== selectedDate;
    centredFor.current = selectedDate;
    ghost.scrollIntoView({ block: first ? "center" : "nearest" });
  }, [hasGrid, selectedDate, start, minutes]);

  const moveTo = (next: number) => {
    setStart(clampStart(next));
    setSaveError("");
  };

  const pickDay = (dateKey: string) => {
    setSelectedDate(dateKey);
    setSaveError("");
    // A day that failed to load gets another try when it is picked again.
    setLoadError((current) => (current?.date === dateKey ? null : current));
  };

  const handlePick = (at: number, column: GridColumn) =>
    moveTo(snapPick(at, column, minutes));

  const handleConfirm = async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError("");
    const result = await onConfirm(selectedDate, minutesToTime(start), {
      minutes,
      force: tone === "warn",
    });
    if (!result.ok) {
      setSaving(false);
      setSaveError(result.error);
      // What is on screen may be out of date: load the day again.
      setDays((current) => {
        const next = { ...current };
        delete next[selectedDate];
        return next;
      });
      return;
    }
    onClose();
  };

  const pick: GridPick = {
    range: { start, end: Math.min(DAY_MINUTES, end) },
    tone,
    onPick: handlePick,
    onDrag: moveTo,
    onDragging: (active) => {
      dragging.current = active;
    },
  };
  const shownStatus = saveError || status;
  const shownTone = saveError ? "blocked" : tone;

  return (
    <Dialog
      onClose={onClose}
      labelledBy="reschedule-title"
      allowEscape={!saving}
      backdropClassName="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 p-2 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] sm:p-4 sm:pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-4"
      className="animate-modal-panel @container/cal flex h-full max-h-[52rem] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-accent-muted/30 bg-surface text-foreground shadow-2xl"
    >
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-accent-muted/20 px-4 py-2.5">
        <div className="min-w-0">
          <h3 id="reschedule-title" className="text-lg font-semibold leading-tight">
            Pomeri termin
          </h3>
          <p className="mt-0.5 truncate text-sm text-muted">
            {appointment.clientName}, {appointmentServiceLabel(services, appointment)}
          </p>
          <p className="truncate text-xs text-muted">
            Sada: {dayTitle(original.date)} u {minutesToTime(original.start)}
          </p>
        </div>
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

      <div className="flex min-h-0 flex-1 flex-col @4xl/cal:grid @4xl/cal:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="shrink-0 border-b border-accent-muted/20 px-4 py-3 @4xl/cal:overflow-y-auto @4xl/cal:border-b-0 @4xl/cal:border-r">
          <AdminCalendarPicker
            today={today}
            selectedDate={selectedDate}
            minDate={today}
            onSelect={pickDay}
          />
        </div>

        <div
          ref={scrollerRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3"
        >
          <p
            role="heading"
            aria-level={4}
            className="px-1 pb-1 pt-3 text-sm font-medium"
          >
            {dayTitle(selectedDate)}
          </p>
          {grid ? (
            <p className="px-1 pb-2 text-xs text-muted">
              Prevucite termin ili dodirnite raspored tamo gde treba da počne.
            </p>
          ) : null}
          {!appointment.staffId && people.length > 1 ? (
            <p className="px-1 pb-2 text-xs text-muted">
              Prikazani su svi koji rade ovu uslugu. Zaposlenog birate pri potvrdi.
            </p>
          ) : null}
          {grid ? (
            <AdminDayGrid
              dateKey={selectedDate}
              grid={grid}
              services={services}
              colorFor={colorFor}
              showStaffColors={people.length > 1}
              scale={PICKER_SCALE}
              pick={pick}
            />
          ) : (
            <p className="rounded-xl border bg-surface border-dashed border-accent-muted/30 px-4 py-6 text-center text-sm text-muted">
              {ready ? status : failed || "Učitavanje dana…"}
            </p>
          )}
        </div>
      </div>

      <footer className="shrink-0 border-t border-accent-muted/20 px-4 py-3">
        <p role="status" className="flex min-h-10 items-start gap-2 text-sm leading-5">
          <span
            aria-hidden
            className="mt-1.5 size-2 shrink-0 rounded-full"
            style={{ backgroundColor: TONE_COLOR[shownTone] }}
          />
          <span>{shownStatus}</span>
        </p>

        <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-3 @2xl/cal:flex @2xl/cal:flex-wrap @2xl/cal:items-end @2xl/cal:gap-x-5">
          <div
            role="group"
            aria-labelledby="reschedule-start-label"
            className="flex flex-col items-center @2xl/cal:items-start"
          >
            <p id="reschedule-start-label" className="mb-1 text-xs text-muted">
              Početak
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => moveTo(start - 5)}
                disabled={start <= 0}
                aria-label="Pomeri početak 5 minuta ranije"
                className={STEP_BUTTON}
              >
                −5
              </button>
              <output
                aria-live="polite"
                className={`${FIELD} inline-flex w-14 items-center justify-center font-medium`}
              >
                {minutesToTime(start)}
              </output>
              <button
                type="button"
                onClick={() => moveTo(start + 5)}
                disabled={start >= DAY_MINUTES - 5}
                aria-label="Pomeri početak 5 minuta kasnije"
                className={STEP_BUTTON}
              >
                +5
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center @2xl/cal:items-start">
            <label htmlFor="reschedule-minutes" className="mb-1 block text-xs text-muted">
              Trajanje (min)
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepMinutes(-5)}
                disabled={minutes <= MIN_APPOINTMENT_DURATION}
                aria-label="Smanji trajanje za 5 minuta"
                className={STEP_BUTTON}
              >
                −5
              </button>
              <input
                id="reschedule-minutes"
                type="number"
                inputMode="numeric"
                min={MIN_APPOINTMENT_DURATION}
                max={MAX_APPOINTMENT_DURATION}
                step={5}
                value={minutesText}
                onChange={(event) => {
                  setMinutesText(event.target.value);
                  setSaveError("");
                }}
                aria-invalid={minutesInvalid}
                className={`${FIELD} w-12 [appearance:textfield] px-1 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
              />
              <button
                type="button"
                onClick={() => stepMinutes(5)}
                disabled={minutes >= MAX_APPOINTMENT_DURATION}
                aria-label="Produži trajanje za 5 minuta"
                className={STEP_BUTTON}
              >
                +5
              </button>
            </div>
          </div>

          <div className="col-span-2 grid w-full grid-cols-2 gap-2 @2xl/cal:ml-auto @2xl/cal:w-auto @2xl/cal:min-w-[20rem]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="h-11 rounded-full border border-accent-muted/30 px-4 text-sm transition hover:border-accent disabled:opacity-40"
            >
              Odustani
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={() => void handleConfirm()}
              className={`h-11 rounded-full px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                tone === "warn"
                  ? "border-2 text-foreground hover:brightness-110"
                  : "bg-accent text-on-accent hover:bg-accent-hover"
              }`}
              style={
                tone === "warn"
                  ? {
                      borderColor: TONE_COLOR.warn,
                      backgroundColor: `color-mix(in srgb, ${TONE_COLOR.warn} 22%, transparent)`,
                    }
                  : undefined
              }
            >
              {saving ? (
                <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : tone === "warn" ? (
                "Pomeri svejedno"
              ) : (
                "Pomeri"
              )}
            </button>
          </div>
        </div>
        {minutesInvalid ? (
          <p className="mt-1.5 text-xs text-danger">
            Trajanje: od 15 do 480 minuta, u koracima od 5.
          </p>
        ) : serviceMinutes > 0 && minutes !== serviceMinutes ? (
          <button
            type="button"
            onClick={() => {
              setMinutesText(String(serviceMinutes));
              setSaveError("");
            }}
            className="mt-1.5 text-xs text-muted transition hover:text-accent-text"
          >
            Usluga traje {serviceMinutes} min. Vrati na to
          </button>
        ) : null}
      </footer>
    </Dialog>
  );
}
