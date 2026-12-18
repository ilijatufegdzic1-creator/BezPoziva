"use client";

import { Fragment } from "react";
import { type Appointment, type Service, appointmentServiceLabel } from "@/lib/booking";
import {
  type AgendaRow,
  type DayGrid,
  type MinuteRange,
  buildDayAgenda,
  formatGap,
  minutesToTime,
} from "@/lib/day-grid";
import { type StaffColorFor, appointmentTint } from "@/lib/staff-colors";
import { useSalonNow } from "@/lib/use-salon-now";

const ROW = "grid grid-cols-[2.75rem_minmax(0,1fr)] gap-2.5";

function NowLine({ minutes }: { minutes: number }) {
  return (
    <li aria-hidden className={`${ROW} items-center`}>
      <span className="text-right text-[11px] font-medium tabular-nums text-danger">
        {minutesToTime(minutes)}
      </span>
      <span className="h-0.5 rounded-full bg-danger" />
    </li>
  );
}

/**
 * The day as a plain list: start time on the left, one card per appointment,
 * free stretches as thin dashed rows. The default on phones and for salons
 * with one employee.
 */
export function AdminDayAgenda({
  dateKey,
  grid,
  services,
  showStaff,
  colorFor,
  onOpen,
  onAdd,
}: {
  dateKey: string;
  grid: DayGrid;
  services: Service[];
  /** Name the employee on every card (several people in one list). */
  showStaff: boolean;
  colorFor: StaffColorFor;
  onOpen: (appointment: Appointment) => void;
  /** Makes the free rows clickable: a new appointment from there. */
  onAdd?: (range: MinuteRange) => void;
}) {
  const now = useSalonNow();
  const rows = buildDayAgenda(grid);
  const nowMinutes = now.dateKey === dateKey ? now.minutes : null;

  if (rows.length === 0) {
    return <p className="text-sm text-muted">Nema rezervacija za ovaj dan.</p>;
  }

  const isCurrent = (row: AgendaRow) =>
    nowMinutes !== null &&
    row.kind === "appointment" &&
    row.start <= nowMinutes &&
    nowMinutes < row.end;

  // The line marks "now" between rows; an appointment in progress says so
  // itself, so the line is left out then.
  const showLine =
    nowMinutes !== null &&
    nowMinutes >= grid.start &&
    nowMinutes <= grid.end &&
    !rows.some(isCurrent);
  const firstAhead = rows.findIndex(
    (row) => nowMinutes !== null && row.end > nowMinutes,
  );
  const lineBefore = showLine ? (firstAhead === -1 ? rows.length : firstAhead) : -1;

  return (
    <ol className="grid gap-1.5">
      {rows.map((row, index) => {
        const line =
          lineBefore === index && nowMinutes !== null ? (
            <NowLine minutes={nowMinutes} />
          ) : null;

        if (row.kind === "gap") {
          const label = (
            <>
              <span>
                Slobodno {minutesToTime(row.start)}–{minutesToTime(row.end)}
              </span>
              <span className="flex shrink-0 items-center gap-2 tabular-nums">
                {formatGap(row.end - row.start)}
                {onAdd ? (
                  <span className="font-medium text-accent-text">+ Upiši</span>
                ) : null}
              </span>
            </>
          );
          const gapClass =
            "flex w-full items-center justify-between gap-3 rounded-lg border bg-surface border-dashed border-accent-muted/30 px-3 py-1.5 text-left text-xs text-muted";
          return (
            <Fragment key={`gap-${row.start}`}>
              {line}
              <li className={ROW}>
                <span />
                {onAdd ? (
                  <button
                    type="button"
                    onClick={() => onAdd({ start: row.start, end: row.end })}
                    aria-label={`Novi termin, slobodno ${minutesToTime(row.start)}–${minutesToTime(row.end)}`}
                    className={`${gapClass} transition hover:border-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
                  >
                    {label}
                  </button>
                ) : (
                  <p className={gapClass}>{label}</p>
                )}
              </li>
            </Fragment>
          );
        }

        const { appointment } = row;
        const previous = rows[index - 1];
        const sameStart =
          previous?.kind === "appointment" && previous.start === row.start;
        const done = appointment.status === "completed";
        const past = nowMinutes !== null && row.end <= nowMinutes;
        const current = isCurrent(row);
        const service = appointmentServiceLabel(services, appointment);
        const range = `${minutesToTime(row.start)}–${minutesToTime(row.end)}`;

        return (
          <Fragment key={appointment.id}>
            {line}
            <li className={ROW}>
              <span
                className={`pt-2.5 text-right text-sm font-medium tabular-nums ${
                  past ? "text-muted" : "text-foreground"
                }`}
              >
                {sameStart ? null : minutesToTime(row.start)}
              </span>
              <button
                type="button"
                onClick={() => onOpen(appointment)}
                data-press="soft"
                aria-label={`${range}, ${appointment.clientName}, ${service}${
                  showStaff ? `, ${row.columnName}` : ""
                }`}
                className={`flex min-w-0 items-center gap-3 rounded-xl border border-l-[3px] px-3 py-2 text-left transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  past && !done ? "opacity-70" : ""
                }`}
                style={appointmentTint(colorFor(appointment.staffId), done)}
              >
                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate text-sm font-medium ${
                      done ? "text-muted" : "text-foreground"
                    }`}
                  >
                    {appointment.clientName}
                  </span>
                  <span className="block truncate text-xs text-muted">{service}</span>
                </span>
                <span className="shrink-0 text-right text-xs text-muted">
                  <span className="block tabular-nums">
                    {current ? (
                      <span className="font-medium text-accent-text">U toku</span>
                    ) : (
                      formatGap(row.end - row.start)
                    )}
                  </span>
                  {showStaff ? (
                    <span className="block max-w-28 truncate">{row.columnName}</span>
                  ) : null}
                </span>
              </button>
            </li>
          </Fragment>
        );
      })}
      {lineBefore === rows.length && nowMinutes !== null ? (
        <NowLine minutes={nowMinutes} />
      ) : null}
    </ol>
  );
}
