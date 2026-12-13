"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  type Appointment,
  type Service,
  appointmentServiceLabel,
  formatTime,
  todayInSalon,
} from "@/lib/booking";
import {
  type DayGrid,
  type GridColumn,
  formatGap,
  minutesToTime,
  timeToMinutes,
} from "@/lib/day-grid";

/** Vertical scale: one hour is 96px, a quarter hour 24px. */
const PX_PER_MINUTE = 1.6;
const TIME_COLUMN = "3.5rem";
const MIN_COLUMN_REM = 8.5;

const px = (minutes: number) => minutes * PX_PER_MINUTE;

const nowInSalon = () => ({
  dateKey: todayInSalon(),
  minutes: timeToMinutes(formatTime(new Date())),
});

/** Salon-time "now", refreshed every half minute. */
function useSalonNow() {
  const [now, setNow] = useState(nowInSalon);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(nowInSalon()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

const termsLabel = (count: number) => {
  const lastTwo = count % 100;
  const last = count % 10;
  if (last === 1 && lastTwo !== 11) return `${count} termin`;
  return `${count} termina`;
};

const hourLabel = minutesToTime;

const gridLines: CSSProperties = {
  backgroundImage: [
    "linear-gradient(to bottom, color-mix(in srgb, var(--accent-muted) 35%, transparent) 1px, transparent 1px)",
    "linear-gradient(to bottom, color-mix(in srgb, var(--accent-muted) 12%, transparent) 1px, transparent 1px)",
  ].join(", "),
  backgroundSize: `100% ${px(60)}px, 100% ${px(15)}px`,
};

const offHours: CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(135deg, color-mix(in srgb, var(--muted) 14%, transparent) 0 5px, transparent 5px 11px)",
  backgroundColor: "color-mix(in srgb, var(--background) 55%, transparent)",
};

function ColumnBody({
  column,
  grid,
  services,
  nowMinutes,
  onOpen,
}: {
  column: GridColumn;
  grid: DayGrid;
  services: Service[];
  nowMinutes: number | null;
  onOpen: (appointment: Appointment) => void;
}) {
  const height = px(grid.end - grid.start);
  const shade = (from: number, to: number, key: string) =>
    to > from ? (
      <div
        key={key}
        aria-hidden
        className="pointer-events-none absolute inset-x-0"
        style={{ ...offHours, top: px(from - grid.start), height: px(to - from) }}
      />
    ) : null;

  return (
    <div
      className="relative border-l border-accent-muted/25"
      style={{ ...gridLines, height }}
    >
      {column.working
        ? [
            shade(grid.start, column.working.start, "before"),
            shade(column.working.end, grid.end, "after"),
          ]
        : shade(grid.start, grid.end, "all")}

      {column.gaps.map((gap) => (
        <div
          key={`gap-${gap.start}`}
          aria-hidden
          className="pointer-events-none absolute inset-x-1 flex items-center justify-center"
          style={{ top: px(gap.start - grid.start), height: px(gap.end - gap.start) }}
        >
          <span className="rounded bg-background/70 px-1.5 text-[10px] leading-4 text-muted">
            slobodno {formatGap(gap.end - gap.start)}
          </span>
        </div>
      ))}

      {column.blocks.map((block) => {
        const { appointment } = block;
        const blockHeight = px(block.end - block.start);
        const time = `${minutesToTime(block.start)}–${minutesToTime(block.end)}`;
        const service = appointmentServiceLabel(services, appointment);
        const done = appointment.status === "completed";
        return (
          <button
            key={appointment.id}
            type="button"
            onClick={() => onOpen(appointment)}
            title={`${time} · ${appointment.clientName} · ${service}`}
            className={`absolute z-[1] overflow-hidden rounded-md border border-l-[3px] px-1.5 py-0.5 text-left text-xs leading-4 shadow-sm transition focus-visible:outline-2 focus-visible:outline-accent ${
              done
                ? "border-accent-muted/30 border-l-accent-muted/60 bg-surface text-muted hover:bg-accent-muted/15"
                : "border-accent/30 border-l-accent bg-[color-mix(in_srgb,var(--accent-muted)_28%,var(--surface))] text-foreground hover:bg-[color-mix(in_srgb,var(--accent-muted)_40%,var(--surface))]"
            }`}
            style={{
              top: px(block.start - grid.start) + 1,
              height: Math.max(blockHeight - 2, 14),
              left: `calc(${(block.lane / block.lanes) * 100}% + 3px)`,
              width: `calc(${100 / block.lanes}% - 6px)`,
            }}
          >
            {blockHeight < 34 ? (
              <span className="block truncate">
                <span className="text-muted">{minutesToTime(block.start)}</span>{" "}
                <span className="font-medium">{appointment.clientName}</span>
              </span>
            ) : (
              <>
                <span className="block truncate text-[11px] text-muted">{time}</span>
                <span className="block truncate font-medium">
                  {appointment.clientName}
                </span>
                {blockHeight >= 50 ? (
                  <span className="block truncate text-muted">{service}</span>
                ) : null}
              </>
            )}
          </button>
        );
      })}

      {nowMinutes !== null ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 z-[2] border-t-2 border-red-400"
          style={{ top: px(nowMinutes - grid.start) - 1 }}
        />
      ) : null}
    </div>
  );
}

/**
 * Spreadsheet-like day view: hours down the left, one column per employee,
 * appointments as blocks as tall as they last, off hours hatched.
 */
export function AdminDayGrid({
  dateKey,
  grid,
  services,
  onOpen,
}: {
  dateKey: string;
  grid: DayGrid;
  services: Service[];
  onOpen: (appointment: Appointment) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const now = useSalonNow();
  const nowMinutes =
    now.dateKey === dateKey && now.minutes >= grid.start && now.minutes <= grid.end
      ? now.minutes
      : null;

  const firstBlock = Math.min(
    ...grid.columns.flatMap((column) => column.blocks.map((block) => block.start)),
  );

  // Bring the interesting part into view when another day is picked: the
  // current time today, otherwise the first appointment.
  const focusMinutes = nowMinutes ?? (Number.isFinite(firstBlock) ? firstBlock : null);
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || scrolledFor.current === dateKey) return;
    scrolledFor.current = dateKey;
    scroller.scrollTop =
      focusMinutes === null ? 0 : Math.max(0, px(focusMinutes - grid.start) - 48);
  }, [dateKey, focusMinutes, grid.start]);

  const marks: number[] = [];
  for (let minute = grid.start; minute < grid.end; minute += 30) marks.push(minute);
  const height = px(grid.end - grid.start);
  const columnCount = grid.columns.length;

  return (
    <div
      ref={scrollRef}
      className="max-h-[75vh] overflow-auto rounded-xl border border-accent-muted/25 bg-surface"
      style={{
        // Wide grids scroll inside this box instead of widening the page.
        contain: "inline-size",
        scrollbarWidth: "thin",
        scrollbarColor:
          "color-mix(in srgb, var(--accent-muted) 55%, transparent) transparent",
      }}
    >
      <div
        className="grid"
        style={{
          gridTemplateColumns: `${TIME_COLUMN} repeat(${columnCount}, minmax(${MIN_COLUMN_REM}rem, 1fr))`,
          minWidth: `calc(${TIME_COLUMN} + ${columnCount * MIN_COLUMN_REM}rem)`,
        }}
      >
        <div className="sticky top-0 left-0 z-30 border-b border-accent-muted/25 bg-surface" />
        {grid.columns.map((column) => (
          <div
            key={column.id}
            className="sticky top-0 z-20 min-w-0 border-b border-l border-accent-muted/25 bg-surface px-2 py-2"
          >
            <p className="truncate text-sm font-medium" title={column.name}>
              {column.name}
            </p>
            <p className="truncate text-[11px] text-muted">
              {column.working
                ? `${hourLabel(column.working.start)}–${hourLabel(column.working.end)}`
                : column.blocks.length > 0
                  ? "Van radnog vremena"
                  : "Ne radi"}
              {column.blocks.length > 0 ? ` · ${termsLabel(column.blocks.length)}` : ""}
            </p>
          </div>
        ))}

        <div
          className="sticky left-0 z-10 bg-surface"
          style={{ ...gridLines, height }}
        >
          {marks.map((minute) => {
            const fullHour = minute % 60 === 0;
            return (
              <span
                key={minute}
                className={`absolute right-1.5 tabular-nums ${
                  fullHour ? "text-xs text-foreground" : "text-[10px] text-muted"
                }`}
                style={{ top: px(minute - grid.start) + 2 }}
              >
                {hourLabel(minute)}
              </span>
            );
          })}
          {nowMinutes !== null ? (
            <span
              className="absolute right-0.5 z-[3] rounded bg-red-400 px-1 text-[10px] font-medium leading-4 text-background tabular-nums"
              style={{ top: px(nowMinutes - grid.start) - 8 }}
            >
              {minutesToTime(nowMinutes)}
            </span>
          ) : null}
        </div>

        {grid.columns.map((column) => (
          <ColumnBody
            key={column.id}
            column={column}
            grid={grid}
            services={services}
            nowMinutes={nowMinutes}
            onOpen={onOpen}
          />
        ))}
      </div>
    </div>
  );
}
