"use client";

import { useRef, useState } from "react";
import { AccentSwitch } from "@/components/AccentSwitch";
import { type BusinessHours, DAY_SHORT, ownBreak } from "@/lib/booking";

const DEFAULT_BREAK = { start: "13:00", end: "13:30" };

const timeInputClass =
  // No clock icon on phones: the row is narrow, and a tap opens the picker anyway.
  "w-[5.5rem] min-w-0 rounded-lg border border-accent-muted/30 bg-background px-2 py-1.5 text-center text-sm text-foreground [&::-webkit-calendar-picker-indicator]:hidden sm:w-[7rem] sm:[&::-webkit-calendar-picker-indicator]:block";

/** What stops these hours from being saved, in words for the owner. */
const hoursProblem = (hours: BusinessHours[]) => {
  const bad = hours.find((item) => item.enabled && item.start >= item.end);
  if (bad) return `${bad.label}: početak mora biti pre kraja.`;
  const pause = hours.find(
    (item) => (item.breakStart || item.breakEnd) && !ownBreak(item),
  );
  return pause ? "Pauza: početak mora biti pre kraja." : "";
};

/**
 * Hours that save on every change. A change that cannot be saved yet (the
 * start is after the end while the owner is still typing) stays on screen with
 * a note and is not sent; one the server refuses is rolled back.
 */
export function useSavedHours(
  initial: BusinessHours[],
  save: (
    hours: BusinessHours[],
  ) => Promise<{ ok: true } | { ok: false; error: string }>,
) {
  const [hours, setHours] = useState(initial);
  const [error, setError] = useState("");
  const saved = useRef(initial);

  const change = async (next: BusinessHours[]) => {
    setHours(next);
    const problem = hoursProblem(next);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    const result = await save(next);
    if (!result.ok) {
      setHours(saved.current);
      setError(result.error);
      return;
    }
    saved.current = next;
  };

  return { hours, change, error };
}

/**
 * One row per weekday (on/off, from, to) and one pause that holds on every
 * working day.
 */
export function HoursDayRows({
  hours,
  onChange,
  offLabel = "Zatvoreno",
  pauseHint = "Svakog radnog dana. U pauzi niko ne može da zakaže; termini koji su već upisani ostaju.",
}: {
  hours: BusinessHours[];
  onChange: (next: BusinessHours[]) => void;
  /** Shown in place of the hours on a day that is switched off. */
  offLabel?: string;
  pauseHint?: string;
}) {
  const setDay = (day: number, patch: Partial<BusinessHours>) =>
    onChange(hours.map((item) => (item.day === day ? { ...item, ...patch } : item)));

  // One pause for the whole week: it is stored on every day, so a day that is
  // switched on later has it too.
  const withPause = hours.find((item) => item.breakStart || item.breakEnd);
  const pauseOn = Boolean(withPause);
  const pauseStart = withPause?.breakStart ?? "";
  const pauseEnd = withPause?.breakEnd ?? "";
  const setPause = (breakStart: string, breakEnd: string) =>
    onChange(hours.map((item) => ({ ...item, breakStart, breakEnd })));

  return (
    <div className="grid gap-4">
      <ul className="divide-y divide-accent-muted/15 rounded-xl border border-accent-muted/25 bg-surface">
        {hours.map((item) => (
          <li
            key={item.day}
            className="flex min-h-14 items-center gap-3 px-3 py-2.5 sm:px-4"
          >
            <AccentSwitch
              checked={item.enabled}
              label={`${item.label}, radni dan`}
              onChange={(enabled) => setDay(item.day, { enabled })}
            />
            <span
              className={`min-w-0 flex-1 ${item.enabled ? "" : "text-muted"}`}
            >
              <span className="sm:hidden">{DAY_SHORT[item.day]}</span>
              <span className="hidden sm:inline">{item.label}</span>
            </span>
            {item.enabled ? (
              <span className="flex items-center gap-1.5">
                <input
                  type="time"
                  aria-label={`${item.label}, od`}
                  value={item.start}
                  onChange={(event) => {
                    if (event.target.value) {
                      setDay(item.day, { start: event.target.value });
                    }
                  }}
                  className={timeInputClass}
                />
                <span aria-hidden className="text-muted">
                  –
                </span>
                <input
                  type="time"
                  aria-label={`${item.label}, do`}
                  value={item.end}
                  onChange={(event) => {
                    if (event.target.value) {
                      setDay(item.day, { end: event.target.value });
                    }
                  }}
                  className={timeInputClass}
                />
              </span>
            ) : (
              <span className="text-sm text-muted">{offLabel}</span>
            )}
          </li>
        ))}
      </ul>

      <div className="rounded-xl border border-accent-muted/25 bg-surface px-3 py-3 sm:px-4">
        <div className="flex items-center gap-3">
          <AccentSwitch
            checked={pauseOn}
            label="Pauza"
            onChange={(on) =>
              on ? setPause(DEFAULT_BREAK.start, DEFAULT_BREAK.end) : setPause("", "")
            }
          />
          <span className="min-w-0 flex-1 font-medium">Pauza</span>
          {pauseOn ? (
            <span className="flex items-center gap-1.5">
              <input
                type="time"
                aria-label="Pauza, od"
                value={pauseStart}
                onChange={(event) => {
                  if (event.target.value) setPause(event.target.value, pauseEnd);
                }}
                className={timeInputClass}
              />
              <span aria-hidden className="text-muted">
                –
              </span>
              <input
                type="time"
                aria-label="Pauza, do"
                value={pauseEnd}
                onChange={(event) => {
                  if (event.target.value) setPause(pauseStart, event.target.value);
                }}
                className={timeInputClass}
              />
            </span>
          ) : (
            <span className="text-sm text-muted">Nema pauze</span>
          )}
        </div>
        <p className="mt-2 text-xs text-muted">{pauseHint}</p>
      </div>
    </div>
  );
}
