"use client";

import { useMemo, useState } from "react";
import {
  MONTH_FULL,
  addCalendarDays,
  isMonthBefore,
  monthPartsFromDateKey,
  todayInSalon,
  toDateTime,
} from "@/lib/booking";

const WEEKDAYS = ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"];

const pad = (value: number) => String(value).padStart(2, "0");

const monthTitle = (month: number, year: number) => {
  const name = MONTH_FULL[month] ?? "";
  const label = `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
  return `${label} ${year}`;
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

export function StatsDayCalendar({
  selectedDay,
  onSelect,
  earliestDate,
}: {
  selectedDay: string | null;
  onSelect: (dateKey: string) => void;
  earliestDate?: string;
}) {
  const today = todayInSalon();
  const earliest = earliestDate ?? addCalendarDays(today, -364);
  const earliestMonth = monthPartsFromDateKey(earliest);
  const latestMonth = monthPartsFromDateKey(today);
  const [{ year, month }, setView] = useState(() =>
    monthPartsFromDateKey(selectedDay ?? today),
  );
  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const atEarliestMonth =
    year === earliestMonth.year && month === earliestMonth.month;
  const atLatestMonth =
    year === latestMonth.year && month === latestMonth.month;

  const shiftMonth = (delta: number) => {
    setView((current) => {
      const next = new Date(Date.UTC(current.year, current.month + delta, 1));
      const nextYear = next.getUTCFullYear();
      const nextMonth = next.getUTCMonth();
      if (
        delta < 0 &&
        isMonthBefore(
          nextYear,
          nextMonth,
          earliestMonth.year,
          earliestMonth.month,
        )
      ) {
        return current;
      }
      if (
        delta > 0 &&
        isMonthBefore(
          latestMonth.year,
          latestMonth.month,
          nextYear,
          nextMonth,
        )
      ) {
        return current;
      }
      return { year: nextYear, month: nextMonth };
    });
  };

  return (
    <div className="mt-3">
      <div className="mb-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          disabled={atEarliestMonth}
          className={`rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition ${
            atEarliestMonth
              ? "cursor-not-allowed opacity-40"
              : "hover:bg-accent-muted/20"
          }`}
        >
          Nazad
        </button>
        <h3 className="text-center text-sm font-medium">
          {monthTitle(month, year)}
        </h3>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          disabled={atLatestMonth}
          className={`rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition ${
            atLatestMonth
              ? "cursor-not-allowed opacity-40"
              : "hover:bg-accent-muted/20"
          }`}
        >
          Dalje
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted sm:text-xs">
        {WEEKDAYS.map((label) => (
          <div key={label} className="py-1">
            {label}
          </div>
        ))}
        {cells.map((dateKey, index) => {
          if (!dateKey) {
            return <div key={`empty-${index}`} className="min-h-10" />;
          }
          const disabled = dateKey > today || dateKey < earliest;
          const isToday = dateKey === today;
          const isSelected = dateKey === selectedDay;
          return (
            <button
              key={dateKey}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(dateKey)}
              className={`flex min-h-10 items-center justify-center rounded-lg border text-sm transition ${
                disabled
                  ? "cursor-not-allowed border-transparent text-muted/40"
                  : isSelected
                    ? "border-accent bg-accent text-on-accent"
                    : isToday
                      ? "border-accent-muted/60 hover:bg-accent-muted/10"
                      : "border-transparent hover:border-accent-muted/30 hover:bg-accent-muted/10"
              }`}
            >
              {Number(dateKey.slice(8, 10))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
