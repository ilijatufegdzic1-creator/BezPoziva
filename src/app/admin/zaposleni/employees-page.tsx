"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  createEmployee,
  restoreEmployee,
  type EmployeesOverview,
} from "@/app/admin/actions/employees";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { ArchivedList } from "@/components/ArchivedList";
import { PendingLink } from "@/components/PendingLink";
import { SaveButton } from "@/components/SaveButton";
import { SegmentedControl } from "@/components/SegmentedControl";
import { DAY_SHORT, weekdayInSalon } from "@/lib/booking";
import { formatGap, minutesToTime } from "@/lib/day-grid";
import type { DayLoad } from "@/lib/employee-load";
import { timeOffUntilLabel } from "@/lib/time-off";

type View = "today" | "week";
type EmployeeRow = EmployeesOverview["employees"][number];

const VIEW_OPTIONS: { id: View; label: string }[] = [
  { id: "today", label: "Danas" },
  { id: "week", label: "Ova nedelja" },
];

/** 1 termin, 2 termina, 5 termina, 21 termin. */
const terminLabel = (count: number) =>
  `${count} ${count % 10 === 1 && count % 100 !== 11 ? "termin" : "termina"}`;

const loadLabel = (busy: number, work: number) =>
  work > 0 ? `zauzeto ${formatGap(busy)} od ${formatGap(work)}` : "";

/** The working day as a strip: booked time filled, the pause hatched. */
/** The name, with a mark when the employee has their own link to /tim. */
function EmployeeName({ employee }: { employee: { name: string; hasLink: boolean } }) {
  return (
    <span className="flex min-w-0 items-baseline gap-2">
      <span className="min-w-0 truncate font-medium">{employee.name}</span>
      {employee.hasLink ? (
        <span
          title="Ima svoj link za ulaz"
          className="shrink-0 rounded-full border border-accent-muted/40 px-1.5 text-[11px] leading-4 text-muted"
        >
          link
        </span>
      ) : null}
    </span>
  );
}

function DayStrip({ load }: { load: DayLoad }) {
  const working = load.working;
  if (!working) return null;
  const span = working.end - working.start;
  const place = (start: number, end: number) => ({
    left: `${((Math.max(start, working.start) - working.start) / span) * 100}%`,
    width: `${((Math.min(end, working.end) - Math.max(start, working.start)) / span) * 100}%`,
  });
  // Five evenly spaced marks; a mark that is not on a full hour says so.
  const ticks = Array.from({ length: 5 }, (_, index) => {
    const minutes = Math.round(working.start + (span * index) / 4);
    const rest = minutes % 60;
    return rest === 0
      ? String(minutes / 60)
      : `${Math.floor(minutes / 60)}:${String(rest).padStart(2, "0")}`;
  });
  return (
    <div>
      <div
        role="img"
        aria-label={`Zauzeto ${formatGap(load.busyMinutes)} od ${formatGap(load.workMinutes)}`}
        className="relative h-3 overflow-hidden rounded-full bg-accent-muted/15"
      >
        {load.pauses.map((pause) => (
          <span
            key={`pause-${pause.start}`}
            className="absolute inset-y-0 bg-[repeating-linear-gradient(135deg,transparent_0_3px,color-mix(in_srgb,var(--muted)_45%,transparent)_3px_5px)]"
            style={place(pause.start, pause.end)}
          />
        ))}
        {load.blocks
          .filter((block) => block.end > working.start && block.start < working.end)
          .map((block) => (
            <span
              key={block.start}
              className="absolute inset-y-0 rounded-[3px] bg-accent"
              style={place(block.start, block.end)}
            />
          ))}
      </div>
      <div
        aria-hidden
        className="mt-1 flex justify-between text-[10px] text-muted"
      >
        {ticks.map((hour, index) => (
          <span key={index}>{hour}</span>
        ))}
      </div>
    </div>
  );
}

function TodayCard({ employee, today }: { employee: EmployeeRow; today: string }) {
  const load = employee.today;
  const working = load.working;
  const free = !working
    ? ""
    : employee.freeFrom === null
      ? "Popunjeno do kraja dana"
      : employee.freeNow
        ? "Slobodno sada"
        : `Slobodno od ${minutesToTime(employee.freeFrom)}`;
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <EmployeeName employee={employee} />
        <span className="shrink-0 text-sm text-muted">
          {working
            ? `${minutesToTime(working.start)}–${minutesToTime(working.end)}`
            : employee.timeOffUntil
              ? "Na odmoru"
              : "Ne radi danas"}
        </span>
      </span>
      {working ? (
        <>
          <span className="mt-3 block">
            <DayStrip load={load} />
          </span>
          <span className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
            <span className="text-muted">
              {terminLabel(load.count)} · {loadLabel(load.busyMinutes, load.workMinutes)}
            </span>
            <span className="text-accent-text">{free} ›</span>
          </span>
        </>
      ) : (
        <span className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs text-muted">
          <span>
            {employee.timeOffUntil
              ? `Odmor do ${timeOffUntilLabel(employee.timeOffUntil, today)}${
                  employee.next ? " · " : ""
                }`
              : ""}
            {employee.next
              ? `${employee.timeOffUntil ? "radi" : "Radi"} ${employee.next.label}, ${employee.next.hours}${
                  employee.next.count > 0
                    ? ` · već ${terminLabel(employee.next.count)}`
                    : ""
                }`
              : employee.timeOffUntil
                ? ""
                : "Nema radnih dana u narednih sedam dana"}
            {load.count > 0 ? ` · danas ipak ${terminLabel(load.count)}` : ""}
          </span>
          <span aria-hidden className="text-accent-text">
            ›
          </span>
        </span>
      )}
    </>
  );
}

function WeekCard({ employee, today }: { employee: EmployeeRow; today: string }) {
  const count = employee.week.reduce((sum, day) => sum + day.count, 0);
  const busy = employee.week.reduce((sum, day) => sum + day.busyMinutes, 0);
  const work = employee.week.reduce((sum, day) => sum + day.workMinutes, 0);
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <EmployeeName employee={employee} />
        <span className="shrink-0 text-sm text-muted">{terminLabel(count)}</span>
      </span>
      <span
        role="img"
        aria-label={`Ove nedelje ${terminLabel(count)}${work > 0 ? `, ${loadLabel(busy, work)}` : ""}`}
        className="mt-3 grid grid-cols-7 gap-1.5"
      >
        {employee.week.map((day) => {
          const share =
            day.workMinutes > 0
              ? Math.min(1, day.busyMinutes / day.workMinutes)
              : 0;
          const isToday = day.dateKey === today;
          return (
            <span key={day.dateKey} className="grid gap-1 text-center">
              <span
                className={`relative block h-12 overflow-hidden rounded-md ${
                  day.working
                    ? "bg-accent-muted/15"
                    : "border border-dashed border-accent-muted/30"
                }`}
              >
                {day.working ? (
                  <span
                    className="absolute inset-x-0 bottom-0 bg-accent"
                    style={{ height: `${Math.round(share * 100)}%` }}
                  />
                ) : day.timeOff ? (
                  <span
                    title="Odmor"
                    className="absolute inset-0 grid place-items-center text-[10px] text-muted"
                  >
                    odmor
                  </span>
                ) : null}
              </span>
              <span
                className={`text-[10px] ${
                  isToday ? "font-semibold text-accent-text" : "text-muted"
                }`}
              >
                {DAY_SHORT[weekdayInSalon(day.dateKey)]}
              </span>
              <span className="text-[10px] text-muted">
                {day.working || day.count > 0 ? day.count : "–"}
              </span>
            </span>
          );
        })}
      </span>
      <span className="mt-2 flex items-baseline justify-between gap-3 text-xs text-muted">
        <span>
          {work > 0
            ? loadLabel(busy, work)
            : employee.week.some((day) => day.timeOff)
              ? "Na odmoru ove nedelje"
              : "Ne radi ove nedelje"}
        </span>
        <span aria-hidden className="text-accent-text">
          ›
        </span>
      </span>
    </>
  );
}

export function EmployeesPage({
  initial = null,
  loadError = "",
}: {
  initial?: EmployeesOverview | null;
  loadError?: string;
}) {
  const router = useRouter();
  const [view, setView] = useState<View>("today");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [message, setMessage] = useState("");

  const addEmployee = async () => {
    const result = await createEmployee(newName);
    if (!result.ok) {
      setMessage(result.error);
      return false;
    }
    setMessage("");
    router.push(`/admin/zaposleni/${result.id}`);
    return true;
  };

  const bringBack = async (id: string) => {
    const result = await restoreEmployee(id);
    // The list itself comes back with the action, which expires the cache.
    setMessage(result.ok ? "" : result.error);
  };

  return (
    <AdminPageFrame title="Zaposleni" subtitle="Ko radi i koliko je zauzet">
      {!initial ? (
        <p className="rounded-xl border border-accent-muted/20 bg-surface p-4 text-sm text-danger">
          {loadError || "Greška pri učitavanju."}
        </p>
      ) : (
        <div className="max-w-2xl">
          <SegmentedControl
            label="Period"
            options={VIEW_OPTIONS}
            value={view}
            onChange={setView}
            className="mb-4 w-full sm:w-auto"
          />

          <ul className="grid gap-3">
            {initial.employees.map((employee) => (
              <li key={employee.id}>
                <PendingLink
                  href={`/admin/zaposleni/${employee.id}`}
                  className="block rounded-xl border border-accent-muted/25 bg-surface p-4 transition hover:border-accent"
                >
                  <span className="block text-left">
                    {view === "today" ? (
                      <TodayCard employee={employee} today={initial.today} />
                    ) : (
                      <WeekCard employee={employee} today={initial.today} />
                    )}
                  </span>
                </PendingLink>
              </li>
            ))}
          </ul>

          <div className="mt-4">
            {adding ? (
              <div className="rounded-xl border border-accent-muted/25 bg-surface p-4">
                <label className="grid gap-1 text-sm">
                  <span className="text-muted">Ime zaposlenog</span>
                  <input
                    type="text"
                    autoFocus
                    value={newName}
                    maxLength={60}
                    onChange={(event) => setNewName(event.target.value)}
                    className="rounded-xl border border-accent-muted/30 bg-background p-3"
                  />
                </label>
                <p className="mt-2 text-xs text-muted">
                  Dobija radno vreme salona i sve usluge; oboje menjaš na
                  sledećem ekranu.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <SaveButton
                    onClick={() => addEmployee()}
                    className="rounded-full bg-accent px-6 py-2.5 font-medium text-on-accent transition hover:bg-accent-hover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAdding(false);
                      setNewName("");
                      setMessage("");
                    }}
                    className="rounded-full border border-accent-muted/40 px-6 py-2.5 text-sm transition hover:border-accent"
                  >
                    Odustani
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="w-full rounded-xl border border-dashed border-accent-muted/50 px-4 py-3 text-sm font-medium text-accent-text transition hover:border-accent sm:w-auto"
              >
                + Dodaj zaposlenog
              </button>
            )}
            {message ? (
              <p role="alert" className="mt-2 text-sm text-danger">
                {message}
              </p>
            ) : null}
          </div>

          {initial.archived.length > 0 ? (
            <div className="mt-6">
              <ArchivedList
                title="Arhivirani zaposleni"
                items={initial.archived}
                hrefFor={(id) => `/admin/zaposleni/${id}`}
                onRestore={bringBack}
              />
            </div>
          ) : null}

          <p className="mt-4 text-xs text-muted">
            Dodir na zaposlenog otvara njegovo radno vreme, usluge i termine.
            Ako radiš bez zaposlenih, unesi sebe kao zaposlenog.
          </p>
        </div>
      )}
    </AdminPageFrame>
  );
}
