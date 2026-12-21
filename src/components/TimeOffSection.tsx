"use client";

import Link from "next/link";
import { useState } from "react";
import {
  addEmployeeTimeOff,
  deleteEmployeeTimeOff,
} from "@/app/admin/actions/time-off";
import { BusyButton } from "@/components/BusyButton";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import type { TimeOffEntry } from "@/lib/admin/catalog";
import type { BusinessHours } from "@/lib/booking";
import { termsLabel } from "@/lib/day-grid";
import {
  timeOffLabel,
  timeOffProblem,
  workingDaysIn,
  workingDaysLabel,
} from "@/lib/time-off";

const inputClass =
  "w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground";

type Person = {
  id: string;
  name: string;
  /** Working hours as booking sees them, to count the working days in a period. */
  hours: BusinessHours[];
};

/**
 * Odmor: adding and listing the days employees are away. With `onlyEmployeeId`
 * it is one person's own list, without the choice of who.
 */
export function TimeOffSection({
  employees,
  initial,
  closedDays,
  today,
  onlyEmployeeId = "",
}: {
  employees: Person[];
  initial: TimeOffEntry[];
  closedDays: string[];
  today: string;
  onlyEmployeeId?: string;
}) {
  const [entries, setEntries] = useState(initial);
  const [employeeId, setEmployeeId] = useState(
    onlyEmployeeId || (employees.length === 1 ? employees[0].id : ""),
  );
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<TimeOffEntry | null>(null);

  const pickWho = !onlyEmployeeId && employees.length > 1;

  const add = async () => {
    if (!employeeId) {
      setError("Izaberite zaposlenog.");
      return false;
    }
    // One day off needs only the first date.
    const last = end || start;
    const problem = timeOffProblem(start || null, last || null, today);
    if (problem) {
      setError(problem);
      return false;
    }
    const result = await addEmployeeTimeOff(
      employeeId,
      start,
      last,
      Boolean(onlyEmployeeId),
    );
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setEntries(result.timeOff);
    setStart("");
    setEnd("");
    setError("");
    return true;
  };

  const remove = async (entry: TimeOffEntry) => {
    const result = await deleteEmployeeTimeOff(entry.id, onlyEmployeeId);
    setPendingDelete(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setEntries(result.timeOff);
    setError("");
  };

  const current = entries.filter((item) => item.start <= today);
  const upcoming = entries.filter((item) => item.start > today);

  const row = (entry: TimeOffEntry) => {
    // Matched by name too: a demo visitor's copy of the salon has its own ids.
    const person =
      employees.find((item) => item.id === entry.employeeId) ??
      employees.find((item) => item.name === entry.employeeName);
    const days = person ? workingDaysIn(entry, person.hours, closedDays) : null;
    return (
      <li
        key={entry.id}
        className="rounded-xl border border-accent-muted/20 bg-surface px-3 py-2.5 text-sm"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0">
            {onlyEmployeeId ? null : (
              <span className="font-medium [overflow-wrap:anywhere]">
                {entry.employeeName}
                <span aria-hidden className="text-muted">
                  {" · "}
                </span>
              </span>
            )}
            <span>{timeOffLabel(entry, today)}</span>
            {days === null ? null : (
              <span className="block text-xs text-muted">
                {days === 0
                  ? "Tih dana ionako ne radi"
                  : workingDaysLabel(days)}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => setPendingDelete(entry)}
            className="shrink-0 rounded-lg border border-danger/40 px-3 py-1 text-sm hover:bg-danger/20"
          >
            Obriši
          </button>
        </div>
        {entry.booked > 0 ? (
          <p className="mt-2 rounded-lg bg-danger/10 px-3 py-2 text-xs">
            U tom periodu je već upisano: {termsLabel(entry.booked)}. Ostaju
            upisani, pa ih pomerite ili otkažite.{" "}
            <Link
              href={`/admin/zaposleni/${entry.employeeId}/termini`}
              className="text-accent-text underline underline-offset-2"
            >
              Prikaži termine
            </Link>
          </p>
        ) : null}
      </li>
    );
  };

  return (
    <div>
      <div className="rounded-xl border border-accent-muted/25 bg-surface p-4">
        <h2 className="mb-3 font-medium">Dodaj odmor</h2>
        <div
          className={`grid gap-3 sm:items-end ${
            pickWho
              ? "sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
              : "sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          }`}
        >
          {pickWho ? (
            <label className="grid min-w-0 gap-1 text-xs text-muted">
              Ko
              <select
                value={employeeId}
                onChange={(event) => {
                  setEmployeeId(event.target.value);
                  setError("");
                }}
                className={inputClass}
              >
                <option value="">Izaberite</option>
                {employees.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:contents">
            <label className="grid min-w-0 gap-1 text-xs text-muted">
              Od
              <input
                type="date"
                value={start}
                min={today}
                onChange={(event) => {
                  setStart(event.target.value);
                  setError("");
                }}
                className={inputClass}
              />
            </label>
            <label className="grid min-w-0 gap-1 text-xs text-muted">
              Do
              <input
                type="date"
                value={end}
                min={start || today}
                onChange={(event) => {
                  setEnd(event.target.value);
                  setError("");
                }}
                className={inputClass}
              />
            </label>
          </div>
          <BusyButton
            onClick={add}
            className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
          >
            Dodaj
          </BusyButton>
        </div>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted">
            Za jedan dan dovoljno je „Od“.
          </p>
        )}
      </div>

      {entries.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nema upisanog odmora.</p>
      ) : (
        <>
          {current.length > 0 ? (
            <>
              <h3 className="mt-5 mb-2 text-xs font-medium tracking-wide text-muted uppercase">
                Sada na odmoru
              </h3>
              <ul className="grid gap-2">{current.map(row)}</ul>
            </>
          ) : null}
          {upcoming.length > 0 ? (
            <>
              <h3 className="mt-5 mb-2 text-xs font-medium tracking-wide text-muted uppercase">
                Predstoji
              </h3>
              <ul className="grid gap-2">{upcoming.map(row)}</ul>
            </>
          ) : null}
        </>
      )}

      {pendingDelete ? (
        <ConfirmCancelModal
          message={`Odmor ${timeOffLabel(pendingDelete, today)} će biti obrisan, pa klijenti opet mogu da zakažu tih dana.`}
          confirmLabel="Obriši"
          onConfirm={() => remove(pendingDelete)}
          onClose={() => setPendingDelete(null)}
        />
      ) : null}
    </div>
  );
}
