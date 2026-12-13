"use client";

import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@/components/Dialog";
import type { RescheduleOptions } from "@/app/admin/actions/appointments";
import {
  MAX_APPOINTMENT_DURATION,
  MIN_APPOINTMENT_DURATION,
  MONTH_FULL,
  formatClosedDateLabel,
  isMonthBefore,
  toDateTime,
  todayInSalon,
} from "@/lib/booking";

type SlotResult =
  | { ok: true; slots: string[] }
  | { ok: false; error: string };

type StaffOption = { id: string; name: string };

type RescheduleModalProps = {
  appointmentId: string;
  /** Day the calendar opens on; today when it is missing or already past. */
  initialDate?: string;
  /** Shows a length field; slots are then offered for the length entered. */
  duration?: { current: number; service: number };
  /**
   * Employees to choose from, for a reservation that has none yet. The
   * choice narrows the slots and is assigned when the move is saved.
   */
  staffOptions?: StaffOption[];
  initialStaffId?: string;
  /** Moving a pending reservation also confirms it. */
  confirms?: boolean;
  onLoadSlots: (
    appointmentId: string,
    dateKey: string,
    options?: RescheduleOptions,
  ) => Promise<SlotResult>;
  onConfirm: (
    dateKey: string,
    slot: string,
    options: RescheduleOptions,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onClose: () => void;
};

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

const WEEKDAYS = ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"];

const pad = (value: number) => String(value).padStart(2, "0");

const monthTitle = (month: number) => {
  const name = MONTH_FULL[month] ?? "";
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
};

const monthCells = (year: number, month: number) => {
  const firstKey = `${year}-${pad(month + 1)}-01`;
  const weekday = toDateTime(firstKey, "12:00").getUTCDay();
  const mondayOffset = (weekday + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: Array<string | null> = Array.from(
    { length: mondayOffset },
    () => null,
  );
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(`${year}-${pad(month + 1)}-${pad(day)}`);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
};

export function RescheduleModal({
  appointmentId,
  initialDate,
  duration,
  staffOptions,
  initialStaffId = "",
  confirms = false,
  onLoadSlots,
  onConfirm,
  onClose,
}: RescheduleModalProps) {
  const today = todayInSalon();
  const startDate = initialDate && initialDate >= today ? initialDate : today;
  const [{ year, month }, setView] = useState(() => {
    const [y, m] = startDate.split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const [selectedDate, setSelectedDate] = useState(startDate);
  const [minutesText, setMinutesText] = useState(
    duration ? String(duration.current || duration.service) : "",
  );
  const [staffId, setStaffId] = useState(initialStaffId);
  const [slots, setSlots] = useState<string[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [pickedSlot, setPickedSlot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // While the length field holds something invalid, keep the last valid value
  // so the slot list does not flicker away mid-typing.
  const typedMinutes = duration ? parseMinutes(minutesText) : null;
  const [minutes, setMinutes] = useState<number | undefined>(
    duration ? duration.current || duration.service : undefined,
  );
  if (typedMinutes !== null && typedMinutes !== minutes) {
    setMinutes(typedMinutes);
  }
  const minutesInvalid = Boolean(duration) && typedMinutes === null;
  const needsStaff = Boolean(staffOptions && staffOptions.length > 1) && !staffId;

  const requestKey = `${selectedDate}|${minutes ?? ""}|${staffId}`;
  const loading = loadedKey !== requestKey;

  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const atCurrentMonth = `${year}-${pad(month + 1)}` === today.slice(0, 7);

  useEffect(() => {
    let cancelled = false;
    const key = `${selectedDate}|${minutes ?? ""}|${staffId}`;
    void onLoadSlots(appointmentId, selectedDate, {
      minutes,
      staffId: staffId || undefined,
    })
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setSlots([]);
          setLoadedKey(key);
          setMessage(result.error);
          return;
        }
        setSlots(result.slots);
        // A new length or employee can take the picked time away.
        setPickedSlot((current) =>
          current && result.slots.includes(current) ? current : null,
        );
        setLoadedKey(key);
        setMessage("");
      })
      .catch((error) => {
        if (cancelled) return;
        setSlots([]);
        setLoadedKey(key);
        setMessage(
          error instanceof Error ? error.message : "Greška pri učitavanju termina.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [appointmentId, onLoadSlots, selectedDate, minutes, staffId]);

  const shiftMonth = (delta: number) => {
    setView((current) => {
      const next = new Date(Date.UTC(current.year, current.month + delta, 1));
      const nextYear = next.getUTCFullYear();
      const nextMonth = next.getUTCMonth();
      const [todayYear, todayMonth] = today.split("-").map(Number);
      if (
        delta < 0 &&
        isMonthBefore(nextYear, nextMonth, todayYear, todayMonth - 1)
      ) {
        return current;
      }
      return { year: nextYear, month: nextMonth };
    });
  };

  const canSave = Boolean(pickedSlot) && !minutesInvalid && !needsStaff && !loading;

  const handleConfirm = async () => {
    if (!pickedSlot || !canSave || saving) return;
    setSaving(true);
    setMessage("");
    const result = await onConfirm(selectedDate, pickedSlot, {
      minutes,
      staffId: staffId || undefined,
    });
    if (!result.ok) {
      setSaving(false);
      setMessage(result.error);
      return;
    }
    onClose();
  };

  return (
    <Dialog
      onClose={onClose}
      labelledBy="reschedule-title"
      allowEscape={!saving}
      backdropClassName="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 p-4"
      className="animate-modal-panel flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-accent-muted/30 bg-surface text-foreground shadow-2xl"
    >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 pb-4">
        <h3 id="reschedule-title" className="text-xl font-semibold">
          {confirms ? "Pomeri i potvrdi" : "Pomeri termin"}
        </h3>
        <p className="mt-2 text-sm text-muted">
          {confirms
            ? "Izaberite novi datum i sat. Termin se potvrđuje, a klijent dobija potvrdu sa novim vremenom."
            : "Izaberite novi datum i sat. Usluge ostaju iste."}
        </p>

        {duration ? (
          <div className="mt-4">
            <label
              htmlFor="reschedule-minutes"
              className="mb-1.5 block text-sm text-muted"
            >
              Trajanje (min)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id="reschedule-minutes"
                type="number"
                inputMode="numeric"
                min={MIN_APPOINTMENT_DURATION}
                max={MAX_APPOINTMENT_DURATION}
                step={5}
                value={minutesText}
                onChange={(event) => setMinutesText(event.target.value)}
                className="w-24 rounded-lg border border-accent-muted/40 bg-background px-3 py-1.5 text-sm"
              />
              {duration.service > 0 && minutes !== duration.service ? (
                <button
                  type="button"
                  onClick={() => setMinutesText(String(duration.service))}
                  className="text-xs text-muted transition hover:text-accent-text"
                >
                  Usluga: {duration.service} min — vrati
                </button>
              ) : null}
            </div>
            {minutesInvalid ? (
              <p className="mt-1.5 text-xs text-red-300">
                Od 15 do 480 minuta, u koracima od 5.
              </p>
            ) : null}
          </div>
        ) : null}

        {staffOptions && staffOptions.length > 1 ? (
          <div className="mt-4">
            <p className="mb-1.5 text-sm text-muted">Zaposleni</p>
            <div className="flex flex-wrap gap-2">
              {staffOptions.map((employee) => (
                <button
                  key={employee.id}
                  type="button"
                  aria-pressed={staffId === employee.id}
                  onClick={() =>
                    setStaffId((current) =>
                      current === employee.id ? "" : employee.id,
                    )
                  }
                  className={`rounded-lg border px-3 py-1 text-sm transition ${
                    staffId === employee.id
                      ? "border-accent bg-accent-muted/20 text-foreground"
                      : "border-accent-muted/30 text-muted hover:border-accent"
                  }`}
                >
                  {employee.name}
                </button>
              ))}
            </div>
            {needsStaff ? (
              <p className="mt-1.5 text-xs text-muted">
                Izaberite zaposlenog pre potvrde. Do tada su prikazani svi
                slobodni termini.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 mb-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            disabled={atCurrentMonth}
            className={`rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition ${
              atCurrentMonth
                ? "cursor-not-allowed opacity-40"
                : "hover:bg-accent-muted/20"
            }`}
          >
            Nazad
          </button>
          <h4 className="text-center text-sm font-medium">{monthTitle(month)}</h4>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
          >
            Dalje
          </button>
        </div>

        <div className="grid min-w-0 grid-cols-7 gap-1 text-center text-[11px] text-muted sm:text-xs">
          {WEEKDAYS.map((label) => (
            <div key={label} className="py-1">
              {label}
            </div>
          ))}
          {cells.map((dateKey, index) => {
            if (!dateKey) {
              return <div key={`empty-${index}`} className="min-h-10" />;
            }
            const isPast = dateKey < today;
            const isToday = dateKey === today;
            const isSelected = dateKey === selectedDate;
            const dayNumber = Number(dateKey.slice(8, 10));
            return (
              <button
                key={dateKey}
                type="button"
                disabled={isPast}
                onClick={() => {
                  setSelectedDate(dateKey);
                  setPickedSlot(null);
                  setMessage("");
                }}
                className={`flex min-h-10 min-w-0 flex-col items-center justify-center rounded-lg border px-0.5 py-1 transition ${
                  isPast
                    ? "cursor-not-allowed border-transparent text-muted/40"
                    : isSelected
                      ? "border-accent bg-accent-muted/20 text-foreground"
                      : isToday
                        ? "border-accent-muted/60 text-foreground hover:bg-accent-muted/10"
                        : "border-transparent text-foreground hover:border-accent-muted/30 hover:bg-accent-muted/10"
                }`}
              >
                <span className="text-sm">{dayNumber}</span>
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-sm font-medium">
          {formatClosedDateLabel(selectedDate)}
        </p>
        {loading ? (
          <p className="mt-2 text-sm text-muted">Učitavanje...</p>
        ) : slots.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            Nema slobodnih termina za ovaj dan.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((slot) => (
              <button
                type="button"
                key={slot}
                onClick={() => setPickedSlot(slot)}
                className={`rounded-lg border px-3 py-3 text-sm transition ${
                  pickedSlot === slot
                    ? "border-accent bg-accent text-on-accent"
                    : "border-accent-muted/30 bg-surface hover:border-accent"
                }`}
              >
                {slot}
              </button>
            ))}
          </div>
        )}

        {message ? (
          <p className="mt-3 text-sm text-muted">{message}</p>
        ) : null}
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-accent-muted/20 bg-surface px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-accent-muted/30 px-4 py-3 text-sm transition hover:border-accent"
          >
            Odustani
          </button>
          <button
            type="button"
            disabled={!canSave || saving}
            onClick={() => void handleConfirm()}
            className="rounded-full bg-accent px-4 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? (
              <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : confirms ? (
              "Pomeri i potvrdi"
            ) : (
              "Pomeri"
            )}
          </button>
        </div>
    </Dialog>
  );
}
