"use client";

import { useMemo, useState } from "react";
import {
  type Appointment,
  type Service,
  appointmentDurationMinutes,
  appointmentServiceIds,
  appointmentServiceLabel,
  combinedDuration,
  MAX_APPOINTMENT_DURATION,
  MIN_APPOINTMENT_DURATION,
  DAY_FULL,
  MONTH_FULL,
  earliestCalendarMonthStart,
  formatTime,
  isMonthBefore,
  monthPartsFromDateKey,
  toDateKey,
  toDateTime,
  todayInSalon,
  canMarkNoShow,
} from "@/lib/booking";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { RescheduleModal } from "@/components/RescheduleModal";
import { SaveButton } from "@/components/SaveButton";

type EmployeeRef = { id: string; name: string };

type SlotResult =
  | { ok: true; slots: string[] }
  | { ok: false; error: string };

const Chevron = ({ open }: { open: boolean }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden
    className={`mt-0.5 h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`}
  >
    <path
      d="M5 7.5 10 12.5 15 7.5"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

type AdminReservationsCalendarProps = {
  appointments: Appointment[];
  employees: EmployeeRef[];
  services: Service[];
  onCancel: (id: string) => void;
  onNoShow: (id: string) => void;
  onLoadSlots: (appointmentId: string, dateKey: string) => Promise<SlotResult>;
  onReschedule: (
    appointmentId: string,
    dateKey: string,
    slot: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onUpdateDuration: (
    appointmentId: string,
    minutes: number,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
};

const WEEKDAYS = ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"];

const pad = (value: number) => String(value).padStart(2, "0");

const capitalizeWord = (value: string) =>
  value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : "";

const monthTitle = (month: number) => capitalizeWord(MONTH_FULL[month] ?? "");

const selectedDayTitle = (dateKey: string) => {
  const date = toDateTime(dateKey, "12:00");
  const dayName = capitalizeWord(DAY_FULL[date.getUTCDay()] ?? "");
  const monthName = capitalizeWord(MONTH_FULL[date.getUTCMonth()] ?? "");
  return `${dayName}, ${date.getUTCDate()}. ${monthName}`;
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

const staffName = (employees: EmployeeRef[], staffId: string | null) =>
  employees.find((item) => item.id === staffId)?.name ?? "Prvi slobodni";

const defaultDurationMinutes = (
  services: Service[],
  appointment: Appointment,
) =>
  combinedDuration(
    appointmentServiceIds(appointment)
      .map((id) => services.find((item) => item.id === id))
      .filter((item): item is Service => Boolean(item)),
  );

function AppointmentDurationEditor({
  appointment,
  defaultMinutes,
  onSave,
}: {
  appointment: Appointment;
  defaultMinutes: number;
  onSave: (
    appointmentId: string,
    minutes: number,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}) {
  const current = appointmentDurationMinutes(
    appointment.startTime,
    appointment.endTime,
  );
  const [minutes, setMinutes] = useState(String(current || defaultMinutes));
  const [error, setError] = useState("");

  const save = async (raw: string) => {
    const value = Number.parseInt(raw, 10);
    if (
      !Number.isInteger(value) ||
      value < MIN_APPOINTMENT_DURATION ||
      value > MAX_APPOINTMENT_DURATION ||
      value % 5 !== 0
    ) {
      setError("Unesite trajanje od 15 do 480 minuta, u koracima od 5.");
      return false;
    }
    const result = await onSave(appointment.id, value);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError("");
    return true;
  };

  return (
    <div className="mt-3">
      <label className="mb-1.5 block text-sm text-muted">Trajanje (min)</label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min={MIN_APPOINTMENT_DURATION}
          max={MAX_APPOINTMENT_DURATION}
          step={5}
          value={minutes}
          onChange={(event) => setMinutes(event.target.value)}
          className="w-24 rounded-lg border border-accent-muted/40 bg-background px-3 py-1 text-sm"
        />
        <SaveButton
          onClick={() => save(minutes)}
          className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
        />
      </div>
      {defaultMinutes > 0 && defaultMinutes !== current ? (
        <button
          type="button"
          onClick={() => {
            setMinutes(String(defaultMinutes));
            void save(String(defaultMinutes));
          }}
          className="mt-2 text-xs text-muted transition hover:text-accent-text"
        >
          Usluga: {defaultMinutes} min — vrati
        </button>
      ) : null}
      {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
    </div>
  );
}

export function AdminReservationsCalendar({
  appointments,
  employees,
  services,
  onCancel,
  onNoShow,
  onLoadSlots,
  onReschedule,
  onUpdateDuration,
}: AdminReservationsCalendarProps) {
  const today = todayInSalon();
  const earliestMonth = monthPartsFromDateKey(earliestCalendarMonthStart());
  const [{ year, month }, setView] = useState(() => {
    const [y, m] = today.split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [staffFilterId, setStaffFilterId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [noShowId, setNoShowId] = useState<string | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);

  const showStaffFilter = employees.length > 1;

  const visibleAppointments = useMemo(
    () =>
      staffFilterId
        ? appointments.filter((item) => item.staffId === staffFilterId)
        : appointments,
    [appointments, staffFilterId],
  );

  const counts = useMemo(() => {
    const next = new Map<string, number>();
    for (const item of visibleAppointments) {
      const key = toDateKey(new Date(item.startTime));
      next.set(key, (next.get(key) ?? 0) + 1);
    }
    return next;
  }, [visibleAppointments]);

  const cells = useMemo(() => monthCells(year, month), [year, month]);

  const dayAppointments = useMemo(
    () =>
      visibleAppointments
        .filter((item) => toDateKey(new Date(item.startTime)) === selectedDate)
        .sort(
          (a, b) =>
            new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
        ),
    [visibleAppointments, selectedDate],
  );

  const atEarliestMonth =
    year === earliestMonth.year && month === earliestMonth.month;

  const shiftMonth = (delta: number) => {
    setExpandedId(null);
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
      return { year: nextYear, month: nextMonth };
    });
  };

  return (
    <div className="min-w-0">
      <div className="mb-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          disabled={atEarliestMonth}
          aria-disabled={atEarliestMonth}
          className={`rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition ${
            atEarliestMonth
              ? "cursor-not-allowed opacity-40"
              : "hover:bg-accent-muted/20"
          }`}
        >
          Nazad
        </button>
        <h3 className="text-center text-sm font-medium sm:text-base">
          {monthTitle(month)}
        </h3>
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
            return <div key={`empty-${index}`} className="min-h-14 sm:min-h-14" />;
          }
          const count = counts.get(dateKey) ?? 0;
          const isToday = dateKey === today;
          const isSelected = dateKey === selectedDate;
          const dayNumber = Number(dateKey.slice(8, 10));
          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => {
                setSelectedDate(dateKey);
                setExpandedId(null);
              }}
              className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-lg border px-0.5 py-1.5 transition ${
                isSelected
                  ? "border-accent bg-accent-muted/20"
                  : isToday
                    ? "border-accent-muted/60 hover:bg-accent-muted/10"
                    : count > 0
                      ? "border-accent-muted/25 hover:border-accent-muted/40 hover:bg-accent-muted/10"
                      : "border-transparent hover:border-accent-muted/30 hover:bg-accent-muted/10"
              }`}
            >
              <span className="text-sm text-foreground">{dayNumber}</span>
              {count > 0 ? (
                <span className="mt-0.5 text-[10px] font-medium text-accent-text sm:text-xs">
                  {count}
                </span>
              ) : (
                <span className="mt-0.5 h-3 sm:h-4" />
              )}
            </button>
          );
        })}
      </div>

      {showStaffFilter ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setStaffFilterId(null);
              setExpandedId(null);
            }}
            className={`rounded-lg border px-3 py-1.5 text-sm transition ${
              staffFilterId === null
                ? "border-accent bg-accent-muted/20 text-foreground"
                : "border-accent-muted/40 text-muted hover:bg-accent-muted/20 hover:text-foreground"
            }`}
          >
            Svi
          </button>
          {employees.map((employee) => (
            <button
              key={employee.id}
              type="button"
              onClick={() => {
                setStaffFilterId(employee.id);
                setExpandedId(null);
              }}
              className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                staffFilterId === employee.id
                  ? "border-accent bg-accent-muted/20 text-foreground"
                  : "border-accent-muted/40 text-muted hover:bg-accent-muted/20 hover:text-foreground"
              }`}
            >
              {employee.name}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 border-t border-accent-muted/20 pt-4">
        <p className="mb-1 text-sm font-medium">
          {selectedDayTitle(selectedDate)}
        </p>
        <p className="mb-3 text-xs text-muted lg:hidden">
          Termini za izabrani dan
        </p>
        {dayAppointments.length === 0 ? (
          <p className="rounded-xl border border-accent-muted/20 p-3 text-sm text-muted">
            Nema rezervacija za ovaj dan.
          </p>
        ) : (
          <>
            <p className="mb-3 hidden text-sm text-muted sm:block">
              Kliknite na termin za više informacija.
            </p>
            <ul className="grid gap-2">
            {dayAppointments.map((item) => {
              const start = new Date(item.startTime);
              const end = new Date(item.endTime);
              const expanded = expandedId === item.id;
              return (
                <li
                  key={item.id}
                  className={`rounded-xl border text-sm transition ${
                    expanded
                      ? "border-accent"
                      : "border-accent-muted/20"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() =>
                      setExpandedId((current) =>
                        current === item.id ? null : item.id,
                      )
                    }
                    className="w-full px-3 py-2 text-left transition hover:bg-accent-muted/10"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">
                            {formatTime(start)} – {formatTime(end)} ·{" "}
                            {appointmentServiceLabel(services, item)}
                          </p>
                          {item.status === "confirmed" ? (
                            <span className="rounded-full border border-accent/40 bg-accent-muted/20 px-2 py-0.5 text-[11px] font-medium text-accent">
                              Potvrđeno
                            </span>
                          ) : item.status === "completed" ? (
                            <span className="rounded-full border border-accent-muted/30 bg-background px-2 py-0.5 text-[11px] font-medium text-muted">
                              Završeno
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-muted">{item.clientName}</p>
                        {showStaffFilter && staffFilterId === null ? (
                          <p className="text-muted">
                            Kod: {staffName(employees, item.staffId)}
                          </p>
                        ) : null}
                      </div>
                      <Chevron open={expanded} />
                    </div>
                  </button>
                  {expanded ? (
                    <div className="border-t border-accent-muted/20 px-3 py-3">
                      <p className="text-muted">Tel: {item.phone}</p>
                      <p className="text-muted">Email: {item.email}</p>
                      {item.note ? (
                        <p className="text-muted">Napomena: {item.note}</p>
                      ) : null}
                      {item.status === "confirmed" ? (
                        <AppointmentDurationEditor
                          key={`${item.id}-${item.endTime}`}
                          appointment={item}
                          defaultMinutes={defaultDurationMinutes(services, item)}
                          onSave={onUpdateDuration}
                        />
                      ) : null}
                      {canMarkNoShow(item.startTime, item.status) ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {item.status === "confirmed" ? (
                            <button
                              type="button"
                              onClick={() => setRescheduleId(item.id)}
                              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
                            >
                              Pomeri termin
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setNoShowId(item.id)}
                            className="rounded-lg border border-red-400/40 px-3 py-1 text-sm hover:bg-red-400/20"
                          >
                            Nije se pojavio
                          </button>
                          {item.status === "confirmed" ? (
                            <button
                              type="button"
                              onClick={() => setCancelId(item.id)}
                              className="rounded-lg border border-red-400/40 px-3 py-1 text-sm hover:bg-red-400/20"
                            >
                              Otkaži termin
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
            </ul>
          </>
        )}
      </div>
      {cancelId ? (
        <ConfirmCancelModal
          onClose={() => setCancelId(null)}
          onConfirm={() => {
            const id = cancelId;
            setCancelId(null);
            onCancel(id);
          }}
        />
      ) : null}
      {noShowId ? (
        <ConfirmCancelModal
          title="Da li ste sigurni?"
          message="Ovaj klijent će biti označen kao da se nije pojavio."
          confirmLabel="Nije se pojavio"
          onClose={() => setNoShowId(null)}
          onConfirm={() => {
            const id = noShowId;
            setNoShowId(null);
            onNoShow(id);
          }}
        />
      ) : null}
      {rescheduleId ? (
        <RescheduleModal
          appointmentId={rescheduleId}
          onLoadSlots={onLoadSlots}
          onConfirm={(dateKey, slot) => onReschedule(rescheduleId, dateKey, slot)}
          onClose={() => setRescheduleId(null)}
        />
      ) : null}
    </div>
  );
}
