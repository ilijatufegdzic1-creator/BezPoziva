"use client";

import { useRef, type CSSProperties } from "react";
import { type Appointment, type Service, appointmentServiceLabel } from "@/lib/booking";
import {
  type DayGrid,
  type GridColumn,
  type MinuteRange,
  formatGap,
  minutesToTime,
} from "@/lib/day-grid";
import { type StaffColorFor, appointmentTint } from "@/lib/staff-colors";
import { useSalonNow } from "@/lib/use-salon-now";

/** Default vertical scale: one hour is 72px, a quarter hour 18px. */
const PX_PER_MINUTE = 1.2;
const TIME_COLUMN = "3.25rem";
const MIN_COLUMN_REM = 8.5;
/** Shorter free stretches are left unlabelled to keep the grid calm. */
const MIN_GAP_LABEL = 60;

/** A line on every hour and a fainter one on the half hour. */
const gridLines = (scale: number): CSSProperties => ({
  backgroundImage: [
    "linear-gradient(to bottom, color-mix(in srgb, var(--accent-muted) 30%, transparent) 1px, transparent 1px)",
    "linear-gradient(to bottom, color-mix(in srgb, var(--accent-muted) 10%, transparent) 1px, transparent 1px)",
  ].join(", "),
  backgroundSize: `100% ${60 * scale}px, 100% ${30 * scale}px`,
});

/**
 * Turns the grid into a time picker: a tap on a column asks for that minute,
 * and `range` is drawn across the columns as the appointment being placed.
 */
export type GridPick = {
  range: MinuteRange;
  /** free: it fits; warn: it fits only if forced; blocked: it cannot go there. */
  tone: "free" | "warn" | "blocked";
  onPick: (minutes: number, column: GridColumn) => void;
};

const PICK_COLOR: Record<GridPick["tone"], string> = {
  free: "var(--accent)",
  warn: "#e0a23a",
  blocked: "#f87171",
};

/** Opaque, so the hour lines stop where the working day does. */
const offHours: CSSProperties = {
  backgroundColor: "var(--background)",
  backgroundImage:
    "repeating-linear-gradient(135deg, color-mix(in srgb, var(--muted) 7%, transparent) 0 1px, transparent 1px 9px)",
};

function ColumnBody({
  column,
  grid,
  services,
  color,
  nowMinutes,
  scale,
  pick,
  pickLabel,
  onOpen,
}: {
  column: GridColumn;
  grid: DayGrid;
  services: Service[];
  color: string;
  nowMinutes: number | null;
  scale: number;
  pick?: GridPick;
  /** The placed appointment's time, written on it in the first column only. */
  pickLabel: boolean;
  onOpen?: (appointment: Appointment) => void;
}) {
  const px = (minutes: number) => minutes * scale;
  const height = px(grid.end - grid.start);
  const Block = onOpen ? "button" : "div";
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
      className={`relative border-l border-accent-muted/20 ${pick ? "cursor-pointer" : ""}`}
      style={{ ...gridLines(scale), height }}
      onClick={
        pick
          ? (event) => {
              const box = event.currentTarget.getBoundingClientRect();
              pick.onPick(grid.start + (event.clientY - box.top) / scale, column);
            }
          : undefined
      }
    >
      {column.working
        ? [
            shade(grid.start, column.working.start, "before"),
            shade(column.working.end, grid.end, "after"),
          ]
        : shade(grid.start, grid.end, "all")}

      {column.gaps
        .filter((gap) => gap.end - gap.start >= MIN_GAP_LABEL)
        .map((gap) => (
          <div
            key={`gap-${gap.start}`}
            aria-hidden
            className="pointer-events-none absolute inset-x-1 flex items-center justify-center"
            style={{ top: px(gap.start - grid.start), height: px(gap.end - gap.start) }}
          >
            <span className="rounded bg-surface px-1.5 text-[11px] leading-4 text-muted/80">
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
          <Block
            key={appointment.id}
            {...(onOpen
              ? { type: "button" as const, onClick: () => onOpen(appointment) }
              : {})}
            title={`${time} · ${appointment.clientName} · ${service}`}
            className={`absolute z-[1] overflow-hidden border border-l-[3px] px-2 text-left ${
              onOpen
                ? "transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-accent"
                : ""
            } ${
              blockHeight < 24
                ? "rounded-md py-0 text-[11px] leading-3"
                : "rounded-lg py-0.5 text-xs leading-4"
            } ${done ? "text-muted" : "text-foreground"}`}
            style={{
              ...appointmentTint(color, done),
              top: px(block.start - grid.start) + 1,
              height: Math.max(blockHeight - 2, 14),
              left: `calc(${(block.lane / block.lanes) * 100}% + 3px)`,
              width: `calc(${100 / block.lanes}% - 6px)`,
            }}
          >
            {blockHeight < 40 ? (
              <span className="block truncate">
                <span className="tabular-nums text-muted">
                  {minutesToTime(block.start)}
                </span>{" "}
                <span className="font-medium">{appointment.clientName}</span>
              </span>
            ) : (
              <>
                <span className="block truncate pt-0.5 text-[13px] font-medium">
                  {appointment.clientName}
                </span>
                <span className="block truncate tabular-nums text-muted">{time}</span>
                {blockHeight >= 58 ? (
                  <span className="block truncate text-muted">{service}</span>
                ) : null}
              </>
            )}
          </Block>
        );
      })}

      {pick ? (
        <div
          aria-hidden
          data-pick-ghost={pickLabel ? "" : undefined}
          className="pointer-events-none absolute inset-x-0.5 z-[3] scroll-mt-20 scroll-mb-6 overflow-hidden rounded-lg border-2 px-1.5 text-xs font-semibold leading-4 tabular-nums text-foreground"
          style={{
            top: px(pick.range.start - grid.start),
            height: Math.max(px(pick.range.end - pick.range.start), 10),
            borderColor: PICK_COLOR[pick.tone],
            backgroundColor: `color-mix(in srgb, ${PICK_COLOR[pick.tone]} 24%, transparent)`,
          }}
        >
          {pickLabel && px(pick.range.end - pick.range.start) >= 20 ? (
            // On its own patch, so it stays readable over what lies beneath.
            <span className="-ml-1 inline-block rounded bg-surface px-1">
              {minutesToTime(pick.range.start)}–{minutesToTime(pick.range.end)}
            </span>
          ) : null}
        </div>
      ) : null}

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
 * Day view with hours down the left and one column per employee. Appointments
 * are blocks as tall as they last; time outside working hours is dimmed. The
 * page scrolls it vertically (the names stay stuck to the top); only a grid
 * wider than its box scrolls sideways, inside the box. Without `onOpen` the
 * appointments are plain blocks; with `pick` the grid picks a time instead.
 */
export function AdminDayGrid({
  dateKey,
  grid,
  services,
  colorFor,
  showStaffColors,
  scale = PX_PER_MINUTE,
  pick,
  onOpen,
}: {
  dateKey: string;
  grid: DayGrid;
  services: Service[];
  colorFor: StaffColorFor;
  /** A colour dot beside each name (several employees). */
  showStaffColors: boolean;
  /** Pixels per minute. */
  scale?: number;
  pick?: GridPick;
  onOpen?: (appointment: Appointment) => void;
}) {
  const px = (minutes: number) => minutes * scale;
  const headRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const now = useSalonNow();
  const nowMinutes =
    now.dateKey === dateKey && now.minutes >= grid.start && now.minutes <= grid.end
      ? now.minutes
      : null;

  const hours: number[] = [];
  for (let minute = grid.start; minute < grid.end; minute += 60) hours.push(minute);
  const height = px(grid.end - grid.start);
  const columnCount = grid.columns.length;
  const tracks: CSSProperties = {
    gridTemplateColumns: `${TIME_COLUMN} repeat(${columnCount}, minmax(${MIN_COLUMN_REM}rem, 1fr))`,
    minWidth: `calc(${TIME_COLUMN} + ${columnCount * MIN_COLUMN_REM}rem)`,
  };

  return (
    <div
      className="rounded-xl border border-accent-muted/25 bg-surface"
      // Wide grids scroll inside this box instead of widening the page.
      style={{ contain: "inline-size" }}
    >
      {/* The names live outside the sideways scroller so they can stick to the
          top of the page; their scroll position follows the body's. */}
      <div
        ref={headRef}
        className="sticky top-0 z-20 overflow-hidden rounded-t-xl border-b border-accent-muted/25 bg-surface"
      >
        <div className="grid" style={tracks}>
          <div className="sticky left-0 z-10 bg-surface" />
          {grid.columns.map((column) => (
            <div
              key={column.id}
              className="min-w-0 border-l border-accent-muted/20 px-2.5 py-2"
            >
              <p className="flex items-center gap-1.5 text-sm font-medium">
                {showStaffColors ? (
                  <span
                    aria-hidden
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: colorFor(column.id) }}
                  />
                ) : null}
                <span className="min-w-0 flex-1 truncate" title={column.name}>
                  {column.name}
                </span>
                {column.blocks.length > 0 ? (
                  <span className="shrink-0 text-xs font-normal tabular-nums text-muted">
                    {column.blocks.length}
                  </span>
                ) : null}
              </p>
              <p className="truncate text-[11px] tabular-nums text-muted">
                {column.working
                  ? `${minutesToTime(column.working.start)}–${minutesToTime(column.working.end)}`
                  : column.blocks.length > 0
                    ? "Van radnog vremena"
                    : "Ne radi"}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div
        ref={bodyRef}
        onScroll={() => {
          if (headRef.current && bodyRef.current) {
            headRef.current.scrollLeft = bodyRef.current.scrollLeft;
          }
        }}
        className="overflow-x-auto overscroll-x-contain rounded-b-xl"
        style={{
          scrollbarWidth: "thin",
          scrollbarColor:
            "color-mix(in srgb, var(--accent-muted) 55%, transparent) transparent",
        }}
      >
        <div className="grid" style={tracks}>
          <div className="sticky left-0 z-10 bg-surface" style={{ height }}>
            {hours.map((minute) => (
              <span
                key={minute}
                className="absolute right-2 text-xs tabular-nums text-muted"
                style={{ top: px(minute - grid.start) + 3 }}
              >
                {minutesToTime(minute)}
              </span>
            ))}
            {nowMinutes !== null ? (
              <span
                className="absolute right-1 z-[3] rounded bg-red-400 px-1 text-[10px] font-medium leading-4 tabular-nums text-background"
                style={{ top: px(nowMinutes - grid.start) - 8 }}
              >
                {minutesToTime(nowMinutes)}
              </span>
            ) : null}
          </div>

          {grid.columns.map((column, index) => (
            <ColumnBody
              key={column.id}
              column={column}
              grid={grid}
              services={services}
              color={colorFor(column.id)}
              nowMinutes={nowMinutes}
              scale={scale}
              pick={pick}
              pickLabel={index === 0}
              onOpen={onOpen}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
