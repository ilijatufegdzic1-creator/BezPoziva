"use client";

import { useMemo, useState } from "react";
import {
  DAY_FULL,
  MONTH_FULL,
  addCalendarDays,
  isMonthBefore,
  monthPartsFromDateKey,
  weekdayInSalon,
  weekStartMonday,
} from "@/lib/booking";
import type { CalendarRange } from "@/lib/calendar-range";
import { termsLabel } from "@/lib/day-grid";

const WEEKDAYS = ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"];

const pad = (value: number) => String(value).padStart(2, "0");

const capitalizeWord = (value: string) =>
  value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : "";

const dateParts = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return { year, month: month - 1, day };
};

const monthTitle = (year: number, month: number, currentYear: number) =>
  `${capitalizeWord(MONTH_FULL[month] ?? "")}${year === currentYear ? "" : ` ${year}`}`;

/** "Ponedeljak, 14. decembar" */
export const dayTitle = (dateKey: string) => {
  const { month, day } = dateParts(dateKey);
  const dayName = capitalizeWord(DAY_FULL[weekdayInSalon(dateKey)] ?? "");
  return `${dayName}, ${day}. ${MONTH_FULL[month] ?? ""}`;
};

/** "14–20. decembar", or "28. dec – 3. jan" across two months. */
export const weekTitle = (weekStart: string) => {
  const from = dateParts(weekStart);
  const to = dateParts(addCalendarDays(weekStart, 6));
  if (from.month === to.month) {
    return `${from.day}–${to.day}. ${MONTH_FULL[from.month] ?? ""}`;
  }
  const short = (month: number) => (MONTH_FULL[month] ?? "").slice(0, 3);
  return `${from.day}. ${short(from.month)} – ${to.day}. ${short(to.month)}`;
};

const monthCells = (year: number, month: number) => {
  const firstKey = `${year}-${pad(month + 1)}-01`;
  const mondayOffset = (weekdayInSalon(firstKey) + 6) % 7;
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

export const ICON_BUTTON_BASE =
  "size-9 shrink-0 items-center justify-center rounded-lg border border-accent-muted/40 text-muted transition hover:bg-accent-muted/20 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted";
export const ICON_BUTTON = `inline-flex ${ICON_BUTTON_BASE}`;

const CHEVRON_TURN = {
  down: "",
  up: "rotate-180",
  left: "rotate-90",
  right: "-rotate-90",
};

export function Chevron({ direction }: { direction: keyof typeof CHEVRON_TURN }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`size-4 ${CHEVRON_TURN[direction]}`}
    >
      <path d="M5 7.5l5 5 5-5" />
    </svg>
  );
}

function DayCell({
  dateKey,
  count,
  showCount,
  wideMonth,
  isToday,
  isSelected,
  disabled,
  onSelect,
}: {
  dateKey: string;
  count: number;
  showCount: boolean;
  wideMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  disabled: boolean;
  onSelect: (dateKey: string) => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(dateKey)}
      aria-pressed={isSelected}
      aria-current={isToday ? "date" : undefined}
      aria-label={`${dayTitle(dateKey)}${count > 0 ? `, ${termsLabel(count)}` : ""}`}
      className={`flex min-w-0 flex-col items-center justify-center rounded-lg border px-0.5 transition disabled:cursor-not-allowed disabled:opacity-40 ${
        showCount
          ? wideMonth
            ? "min-h-14 py-1.5 @4xl/cal:min-h-11 @4xl/cal:py-1"
            : "min-h-14 py-1.5"
          : "min-h-10 py-1"
      } ${
        isSelected
          ? "border-accent bg-accent-muted/20"
          : isToday
            ? "border-accent-muted/60 hover:bg-accent-muted/10"
            : count > 0
              ? "border-accent-muted/25 hover:border-accent-muted/40 hover:bg-accent-muted/10"
              : "border-transparent hover:border-accent-muted/30 hover:bg-accent-muted/10"
      }`}
    >
      <span
        className={`text-sm ${isToday ? "font-semibold text-accent-text" : "text-foreground"}`}
      >
        {dateParts(dateKey).day}
      </span>
      {showCount ? (
        <span className="mt-0.5 h-3.5 text-[11px] font-medium leading-[0.875rem] text-accent-text">
          {count > 0 ? count : null}
        </span>
      ) : null}
    </button>
  );
}

/**
 * Picks a day. In a narrow place it is one week with arrows, and the title
 * opens the whole month; once the nearest `@container/cal` ancestor is at
 * least 56rem wide the month is always shown, unless `wideMonth` is false:
 * then it stays one week at every width.
 */
export function AdminCalendarPicker({
  today,
  selectedDate,
  minDate,
  counts,
  wideMonth = true,
  onSelect,
  onShowDays,
}: {
  today: string;
  selectedDate: string;
  /** Earliest day that can be picked; earlier months cannot be opened. */
  minDate: string;
  /** Appointments per day, shown under the day number. */
  counts?: Map<string, number>;
  /** Show the whole month in a wide container; false keeps the week. */
  wideMonth?: boolean;
  onSelect: (dateKey: string) => void;
  /** A month was opened: its days are about to show their counts. */
  onShowDays?: (days: CalendarRange) => void;
}) {
  const [{ year, month }, setView] = useState(() =>
    monthPartsFromDateKey(selectedDate),
  );
  const [monthOpen, setMonthOpen] = useState(false);
  // The month follows the selected day when that changes from outside (the
  // "Danas" button, stepping a day past the end of the month).
  const [followedDate, setFollowedDate] = useState(selectedDate);
  if (followedDate !== selectedDate) {
    setFollowedDate(selectedDate);
    setView(monthPartsFromDateKey(selectedDate));
  }

  const earliestMonth = monthPartsFromDateKey(minDate);
  const atEarliestMonth =
    year === earliestMonth.year && month === earliestMonth.month;
  const currentYear = dateParts(today).year;
  const showCount = Boolean(counts);

  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const weekStart = weekStartMonday(selectedDate);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addCalendarDays(weekStart, index)),
    [weekStart],
  );

  const showMonth = (shownYear: number, shownMonth: number) => {
    const days = monthCells(shownYear, shownMonth).filter(
      (dateKey): dateKey is string => Boolean(dateKey) && dateKey! >= minDate,
    );
    const from = days[0];
    const to = days[days.length - 1];
    if (from && to) onShowDays?.({ from, to });
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(year, month + delta, 1));
    const nextYear = next.getUTCFullYear();
    const nextMonth = next.getUTCMonth();
    if (
      delta < 0 &&
      isMonthBefore(nextYear, nextMonth, earliestMonth.year, earliestMonth.month)
    ) {
      return;
    }
    setView({ year: nextYear, month: nextMonth });
    showMonth(nextYear, nextMonth);
  };

  const pick = (dateKey: string) => {
    if (dateKey < minDate) return;
    setMonthOpen(false);
    onSelect(dateKey);
  };

  const cell = (dateKey: string) => (
    <DayCell
      key={dateKey}
      dateKey={dateKey}
      count={counts?.get(dateKey) ?? 0}
      showCount={showCount}
      wideMonth={wideMonth}
      isToday={dateKey === today}
      isSelected={dateKey === selectedDate}
      disabled={dateKey < minDate}
      onSelect={pick}
    />
  );

  return (
    <div className="min-w-0">
      {monthOpen ? null : (
        <div
          className={`mb-3 flex items-center justify-between gap-3 ${
            wideMonth ? "@4xl/cal:hidden" : ""
          }`}
        >
          <button
            type="button"
            onClick={() => pick(addCalendarDays(selectedDate, -7))}
            disabled={addCalendarDays(selectedDate, -7) < minDate}
            aria-label="Prethodna nedelja"
            className={ICON_BUTTON}
          >
            <Chevron direction="left" />
          </button>
          <h3 className="min-w-0 text-center text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setMonthOpen(true);
                showMonth(year, month);
              }}
              aria-expanded={false}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1.5 transition hover:bg-accent-muted/20"
            >
              <span className="truncate">{weekTitle(weekStart)}</span>
              <Chevron direction="down" />
            </button>
          </h3>
          <button
            type="button"
            onClick={() => pick(addCalendarDays(selectedDate, 7))}
            aria-label="Sledeća nedelja"
            className={ICON_BUTTON}
          >
            <Chevron direction="right" />
          </button>
        </div>
      )}

      <div
        className={`mb-3 items-center justify-between gap-3 ${
          monthOpen ? "flex" : wideMonth ? "hidden @4xl/cal:flex" : "hidden"
        }`}
      >
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          disabled={atEarliestMonth}
          aria-label="Prethodni mesec"
          className={ICON_BUTTON}
        >
          <Chevron direction="left" />
        </button>
        <h3 className="min-w-0 text-center text-sm font-medium sm:text-base">
          <button
            type="button"
            onClick={() => setMonthOpen(false)}
            aria-expanded
            className={`inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1.5 transition hover:bg-accent-muted/20 ${
              wideMonth ? "@4xl/cal:hidden" : ""
            }`}
          >
            <span className="truncate">{monthTitle(year, month, currentYear)}</span>
            <Chevron direction="up" />
          </button>
          <span className={wideMonth ? "hidden @4xl/cal:inline" : "hidden"}>
            {monthTitle(year, month, currentYear)}
          </span>
        </h3>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="Sledeći mesec"
          className={ICON_BUTTON}
        >
          <Chevron direction="right" />
        </button>
      </div>

      <div className="grid min-w-0 grid-cols-7 gap-1 text-center text-[11px] text-muted sm:text-xs">
        {WEEKDAYS.map((label) => (
          <div key={label} className="py-1">
            {label}
          </div>
        ))}
      </div>

      {monthOpen ? null : (
        <div
          className={`grid min-w-0 grid-cols-7 gap-1 ${
            wideMonth ? "@4xl/cal:hidden" : ""
          }`}
        >
          {weekDays.map(cell)}
        </div>
      )}

      <div
        className={`min-w-0 grid-cols-7 gap-1 ${
          monthOpen ? "grid" : wideMonth ? "hidden @4xl/cal:grid" : "hidden"
        }`}
      >
        {cells.map((dateKey, index) =>
          dateKey ? cell(dateKey) : <div key={`empty-${index}`} />,
        )}
      </div>
    </div>
  );
}
