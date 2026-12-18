"use client";

import { useState } from "react";
import type { HoursAdminData } from "@/app/admin/actions/hours";
import {
  addSalonClosedDay,
  deleteSalonClosedDay,
  updateSalonHours,
} from "@/app/admin/actions/settings";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { HoursDayRows, useSavedHours } from "@/components/HoursDayRows";
import { HoursSummaryList } from "@/components/HoursSummaryList";
import { PendingLink } from "@/components/PendingLink";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  CLOSED_DAY_PAST_MESSAGE,
  dateKeyFromDmy,
  formatClosedDateLabel,
  INITIAL_HOURS,
  ownBreak,
  todayInSalon,
} from "@/lib/booking";

export type HoursTab = "salon" | "zaposleni" | "neradni";

const TAB_OPTIONS: { id: HoursTab; label: string }[] = [
  { id: "salon", label: "Salon" },
  { id: "zaposleni", label: "Zaposleni" },
  { id: "neradni", label: "Neradni dani" },
];

export function HoursPage({
  initial = null,
  loadError = "",
  initialTab = "salon",
}: {
  initial?: HoursAdminData | null;
  loadError?: string;
  initialTab?: HoursTab;
}) {
  const [tab, setTab] = useState<HoursTab>(initialTab);

  const pickTab = (next: HoursTab) => {
    setTab(next);
    // Kept in the address so a reload or the back button returns to this tab.
    window.history.replaceState(
      null,
      "",
      next === "salon" ? window.location.pathname : `?tab=${next}`,
    );
  };

  return (
    <AdminPageFrame title="Radno vreme">
      <SegmentedControl
        label="Deo radnog vremena"
        options={TAB_OPTIONS}
        value={tab}
        onChange={pickTab}
        className="mb-5 w-full text-[13px] sm:w-auto sm:text-sm [&_button]:px-2 sm:[&_button]:px-4"
      />

      {!initial ? (
        <p className="rounded-xl border border-accent-muted/20 bg-surface p-4 text-sm text-danger">
          {loadError || "Greška pri učitavanju."}
        </p>
      ) : tab === "salon" ? (
        <SalonHoursTab initial={initial.salonHours} />
      ) : tab === "zaposleni" ? (
        <EmployeesTab employees={initial.employees} />
      ) : (
        <ClosedDaysTab initial={initial.closedDays} />
      )}
    </AdminPageFrame>
  );
}

function SalonHoursTab({ initial }: { initial: HoursAdminData["salonHours"] }) {
  const { hours, change, error } = useSavedHours(
    initial.length > 0 ? initial : INITIAL_HOURS,
    updateSalonHours,
  );
  return (
    <div className="max-w-2xl">
      <p className="mb-3 text-sm text-muted">
        Kada salon radi. Niko od zaposlenih ne može da primi termin van ovog
        vremena.
      </p>
      <HoursDayRows hours={hours} onChange={(next) => void change(next)} />
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : (
        <p className="mt-3 text-xs text-muted">Svaka izmena se čuva odmah.</p>
      )}
    </div>
  );
}

function EmployeesTab({
  employees,
}: {
  employees: HoursAdminData["employees"];
}) {
  return (
    <div className="max-w-2xl">
      <p className="mb-3 text-sm text-muted">
        Svako može da radi kraće od salona, sa svojom pauzom.
      </p>
      <ul className="grid gap-3">
        {employees.map((employee) => {
          const pause = employee.hours
            .map((item) => ownBreak(item))
            .find((item) => item !== null);
          return (
            <li key={employee.id}>
              <PendingLink
                href={`/admin/zaposleni/${employee.id}/radno-vreme`}
                className="block rounded-xl border border-accent-muted/25 bg-surface p-4 transition hover:border-accent"
              >
                <span className="block text-left">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-medium">{employee.name}</span>
                    <span className="shrink-0 text-sm text-accent-text">
                      Izmeni ›
                    </span>
                  </span>
                  <HoursSummaryList
                    hours={employee.hours}
                    variant="compact"
                    className="mt-2 space-y-1"
                  />
                  {pause ? (
                    <span className="mt-2 block text-xs text-muted">
                      Pauza {pause.start}–{pause.end}
                    </span>
                  ) : null}
                </span>
              </PendingLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ClosedDaysTab({ initial }: { initial: string[] }) {
  const [closedDays, setClosedDays] = useState(initial);
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const upcoming = closedDays.filter((dateKey) => dateKey >= todayInSalon());

  const check = (nextDay: string, nextMonth: string, nextYear: string) => {
    const dateKey =
      nextDay && nextMonth && nextYear
        ? dateKeyFromDmy(nextDay, nextMonth, nextYear)
        : null;
    setError(dateKey && dateKey < todayInSalon() ? CLOSED_DAY_PAST_MESSAGE : "");
  };

  const add = async () => {
    const dateKey = dateKeyFromDmy(day, month, year);
    if (!dateKey) {
      setError("Izaberite dan, mesec i godinu.");
      return;
    }
    if (dateKey < todayInSalon()) {
      setError(CLOSED_DAY_PAST_MESSAGE);
      return;
    }
    const result = await addSalonClosedDay(dateKey);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setClosedDays(result.closedDays);
    setDay("");
    setMonth("");
    setYear("");
    setError("");
  };

  const remove = async (dateKey: string) => {
    const result = await deleteSalonClosedDay(dateKey);
    if (!result.ok) {
      setError(result.error);
      setPendingDelete(null);
      return;
    }
    setClosedDays(result.closedDays);
    setPendingDelete(null);
    setError("");
  };

  const field = (
    label: string,
    placeholder: string,
    maxLength: number,
    value: string,
    onValue: (next: string) => void,
  ) => (
    <label className="grid min-w-0 gap-1 text-xs text-muted">
      {label}
      <input
        type="text"
        inputMode="numeric"
        maxLength={maxLength}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onValue(event.target.value.replace(/\D/g, ""))}
        className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground"
      />
    </label>
  );

  return (
    <div className="max-w-2xl">
      <p className="mb-3 text-sm text-muted">
        Praznici, godišnji odmor i drugi dani kada salon ne radi. Tih dana
        klijenti ne mogu da zakažu.
      </p>

      <div className="rounded-xl border border-accent-muted/25 bg-surface p-4">
        <h2 className="mb-3 font-medium">Dodaj neradan dan</h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="grid min-w-0 flex-1 grid-cols-3 items-end gap-2">
            {field("Dan", "dd", 2, day, (next) => {
              setDay(next);
              check(next, month, year);
            })}
            {field("Mesec", "mm", 2, month, (next) => {
              setMonth(next);
              check(day, next, year);
            })}
            {field("Godina", "gggg", 4, year, (next) => {
              setYear(next);
              check(day, month, next);
            })}
          </div>
          <button
            type="button"
            onClick={() => void add()}
            className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
          >
            Dodaj
          </button>
        </div>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>

      {upcoming.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nema dodatnih neradnih dana.</p>
      ) : (
        <ul className="mt-4 grid gap-2">
          {upcoming.map((dateKey) => (
            <li
              key={dateKey}
              className="flex items-center justify-between gap-3 rounded-xl border border-accent-muted/20 bg-surface px-3 py-2 text-sm"
            >
              <span>{formatClosedDateLabel(dateKey)}</span>
              <button
                type="button"
                onClick={() => setPendingDelete(dateKey)}
                className="rounded-lg border border-danger/40 px-3 py-1 text-sm hover:bg-danger/20"
              >
                Obriši
              </button>
            </li>
          ))}
        </ul>
      )}

      {pendingDelete ? (
        <ConfirmCancelModal
          message="Ovaj neradni dan će biti obrisan."
          confirmLabel="Obriši"
          onConfirm={() => remove(pendingDelete)}
          onClose={() => setPendingDelete(null)}
        />
      ) : null}
    </div>
  );
}
