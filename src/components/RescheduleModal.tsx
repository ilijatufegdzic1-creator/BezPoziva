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

type RescheduleModalProps = {
  appointmentId: string;
  /**
   * Where the appointment is now. The calendar opens on that day with that
   * time already picked, so changing only the length can be saved at once.
   */
  current?: { date: string; slot: string };
  /** Shows a length field; slots are then offered for the length entered. */
  duration?: { current: number; service: number };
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

const stepButtonClass =
  "inline-flex h-8 min-w-10 items-center justify-center rounded-lg border border-accent-muted/40 px-2 text-sm tabular-nums transition hover:bg-accent-muted/20 disabled:cursor-not-allowed disabled:opacity-40";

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
  current,
  duration,
  onLoadSlots,
  onConfirm,
  onClose,
}: RescheduleModalProps) {
  const today = todayInSalon();
  const startDate = current && current.date >= today ? current.date : today;
  const currentDate = current?.date ?? "";
  const currentSlot = current?.slot ?? "";
  const currentSlotOn = (dateKey: string) =>
    currentSlot && currentDate === dateKey ? currentSlot : null;
  const initialMinutes = duration ? duration.current || duration.service : undefined;
  const [{ year, month }, setView] = useState(() => {
    const [y, m] = startDate.split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const [selectedDate, setSelectedDate] = useState(startDate);
  const [minutesText, setMinutesText] = useState(
    duration ? String(duration.current || duration.service) : "",
  );
  const [slots, setSlots] = useState<string[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [pickedSlot, setPickedSlot] = useState<string | null>(() =>
    currentSlotOn(startDate),
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // While the length field holds something invalid, keep the last valid value
  // so the slot list does not flicker away mid-typing.
  const typedMinutes = duration ? parseMinutes(minutesText) : null;
  const [minutes, setMinutes] = useState<number | undefined>(initialMinutes);
  if (typedMinutes !== null && typedMinutes !== minutes) {
    setMinutes(typedMinutes);
  }
  const minutesInvalid = Boolean(duration) && typedMinutes === null;

  // Steps start from what is typed, or the last valid length while the field
  // holds something else, and land on the 5-minute grid.
  const stepBase = typedMinutes ?? minutes ?? MIN_APPOINTMENT_DURATION;
  const stepMinutes = (delta: number) => {
    const next =
      delta > 0
        ? Math.floor(stepBase / 5) * 5 + delta
        : Math.ceil(stepBase / 5) * 5 + delta;
    setMinutesText(
      String(
        Math.min(MAX_APPOINTMENT_DURATION, Math.max(MIN_APPOINTMENT_DURATION, next)),
      ),
    );
  };

  const requestKey = `${selectedDate}|${minutes ?? ""}`;
  const loading = loadedKey !== requestKey;

  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const atCurrentMonth = `${year}-${pad(month + 1)}` === today.slice(0, 7);

  useEffect(() => {
    let cancelled = false;
    const key = `${selectedDate}|${minutes ?? ""}`;
    const ownSlot =
      currentSlot && currentDate === selectedDate ? currentSlot : null;
    void onLoadSlots(appointmentId, selectedDate, { minutes })
      .then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setSlots([]);
          setLoadedKey(key);
          setMessage(result.error);
          return;
        }
        setSlots(result.slots);
        // A new length can take the picked time away; on the appointment's
        // own day, fall back to its current time while that still fits.
        setPickedSlot((picked) =>
          picked && result.slots.includes(picked)
            ? picked
            : ownSlot && result.slots.includes(ownSlot)
              ? ownSlot
              : null,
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
  }, [appointmentId, currentDate, currentSlot, onLoadSlots, selectedDate, minutes]);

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

  const unchanged =
    pickedSlot === currentSlotOn(selectedDate) && minutes === initialMinutes;
  const canSave = Boolean(pickedSlot) && !minutesInvalid && !loading && !unchanged;

  const handleConfirm = async () => {
    if (!pickedSlot || !canSave || saving) return;
    setSaving(true);
    setMessage("");
    const result = await onConfirm(selectedDate, pickedSlot, { minutes });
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
      backdropClassName="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 p-4 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-4"
      className="animate-modal-panel flex h-full max-h-[46rem] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-accent-muted/30 bg-surface text-foreground shadow-2xl"
    >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 pb-4">
        <h3 id="reschedule-title" className="text-xl font-semibold">
          Pomeri termin
        </h3>
        <p className="mt-2 text-sm text-muted">
          Izaberite novi datum i sat ili samo promenite trajanje. Usluge
          ostaju iste.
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
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stepMinutes(-5)}
                  disabled={stepBase <= MIN_APPOINTMENT_DURATION}
                  aria-label="Smanji trajanje za 5 minuta"
                  className={stepButtonClass}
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
                  onChange={(event) => setMinutesText(event.target.value)}
                  className="w-16 [appearance:textfield] rounded-lg border border-accent-muted/40 bg-background px-2 py-1.5 text-center text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  onClick={() => stepMinutes(5)}
                  disabled={stepBase >= MAX_APPOINTMENT_DURATION}
                  aria-label="Produži trajanje za 5 minuta"
                  className={stepButtonClass}
                >
                  +5
                </button>
              </div>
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
                  setPickedSlot(currentSlotOn(dateKey));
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
            ) : (
              "Pomeri"
            )}
          </button>
        </div>
    </Dialog>
  );
}
