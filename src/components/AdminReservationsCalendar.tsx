"use client";

import { useMemo, useState } from "react";
import type { RescheduleOptions } from "@/app/admin/actions/appointments";
import {
  type Appointment,
  type Service,
  DAY_FULL,
  appointmentDurationMinutes,
  MONTH_FULL,
  earliestCalendarMonthStart,
  formatTime,
  isMonthBefore,
  monthPartsFromDateKey,
  serviceDurationFor,
  toDateKey,
  toDateTime,
  todayInSalon,
} from "@/lib/booking";
import {
  buildDayGrid,
  EMPTY_STAFF_SCHEDULE,
  type StaffSchedule,
} from "@/lib/day-grid";
import { AdminAppointmentDialog } from "@/components/AdminAppointmentDialog";
import { AdminDayGrid } from "@/components/AdminDayGrid";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { RescheduleModal } from "@/components/RescheduleModal";

type EmployeeRef = { id: string; name: string };

type SlotResult =
  | { ok: true; slots: string[] }
  | { ok: false; error: string };

type AdminReservationsCalendarProps = {
  appointments: Appointment[];
  employees: EmployeeRef[];
  services: Service[];
  schedule?: StaffSchedule;
  /** Show only this employee (the employee's own page): no staff filter. */
  focusEmployeeId?: string | null;
  onCancel: (id: string) => void;
  onNoShow: (id: string) => void;
  onLoadSlots: (
    appointmentId: string,
    dateKey: string,
    options?: RescheduleOptions,
  ) => Promise<SlotResult>;
  onReschedule: (
    appointmentId: string,
    dateKey: string,
    slot: string,
    options: RescheduleOptions,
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

export function AdminReservationsCalendar({
  appointments,
  employees,
  services,
  schedule = EMPTY_STAFF_SCHEDULE,
  focusEmployeeId = null,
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
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [noShowId, setNoShowId] = useState<string | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const rescheduleAppointment = rescheduleId
    ? (appointments.find((item) => item.id === rescheduleId) ?? null)
    : null;

  const showStaffFilter = employees.length > 1 && !focusEmployeeId;
  const shownEmployeeId = focusEmployeeId ?? staffFilterId;

  const visibleAppointments = useMemo(
    () =>
      shownEmployeeId
        ? appointments.filter((item) => item.staffId === shownEmployeeId)
        : appointments,
    [appointments, shownEmployeeId],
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

  const grid = useMemo(
    () =>
      buildDayGrid({
        dateKey: selectedDate,
        appointments,
        employees,
        schedule,
        onlyEmployeeId: shownEmployeeId,
      }),
    [appointments, employees, schedule, selectedDate, shownEmployeeId],
  );
  const dayCount = counts.get(selectedDate) ?? 0;

  // Looked up live so the dialog follows edits (duration) and closes itself
  // once the appointment is gone (cancelled, no-show).
  const detailsAppointment = detailsId
    ? appointments.find((item) => item.id === detailsId) ?? null
    : null;

  const atEarliestMonth =
    year === earliestMonth.year && month === earliestMonth.month;

  const shiftMonth = (delta: number) => {
    setDetailsId(null);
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
                setDetailsId(null);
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
              setDetailsId(null);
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
                setDetailsId(null);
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
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-sm font-medium">{selectedDayTitle(selectedDate)}</p>
          {grid && dayCount > 0 ? (
            <p className="text-xs text-muted">Kliknite na termin za detalje.</p>
          ) : null}
        </div>
        {grid?.closed ? (
          <p className="mb-3 rounded-xl border border-accent-muted/20 p-3 text-sm text-muted">
            Salon ne radi ovaj dan.
          </p>
        ) : null}
        {grid && dayCount === 0 && !grid.closed ? (
          <p className="mb-3 text-sm text-muted">Nema rezervacija za ovaj dan.</p>
        ) : null}
        {grid ? (
          <AdminDayGrid
            dateKey={selectedDate}
            grid={grid}
            services={services}
            onOpen={(appointment) => setDetailsId(appointment.id)}
          />
        ) : (
          <p className="rounded-xl border border-accent-muted/20 p-3 text-sm text-muted">
            {schedule.closedDays.includes(selectedDate)
              ? "Salon ne radi ovaj dan."
              : "Niko ne radi ovaj dan i nema rezervacija."}
          </p>
        )}
      </div>
      {detailsAppointment ? (
        <AdminAppointmentDialog
          appointment={detailsAppointment}
          services={services}
          staffLabel={
            showStaffFilter && staffFilterId === null
              ? staffName(employees, detailsAppointment.staffId)
              : null
          }
          onClose={() => setDetailsId(null)}
          onReschedule={() => {
            setDetailsId(null);
            setRescheduleId(detailsAppointment.id);
          }}
          onNoShow={() => {
            setDetailsId(null);
            setNoShowId(detailsAppointment.id);
          }}
          onCancel={() => {
            setDetailsId(null);
            setCancelId(detailsAppointment.id);
          }}
          onUpdateDuration={onUpdateDuration}
        />
      ) : null}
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
      {rescheduleAppointment ? (
        <RescheduleModal
          appointmentId={rescheduleAppointment.id}
          current={{
            date: toDateKey(new Date(rescheduleAppointment.startTime)),
            slot: formatTime(new Date(rescheduleAppointment.startTime)),
          }}
          duration={{
            current: appointmentDurationMinutes(
              rescheduleAppointment.startTime,
              rescheduleAppointment.endTime,
            ),
            service: serviceDurationFor(services, rescheduleAppointment),
          }}
          onLoadSlots={onLoadSlots}
          onConfirm={(dateKey, slot, options) =>
            onReschedule(rescheduleAppointment.id, dateKey, slot, options)
          }
          onClose={() => setRescheduleId(null)}
        />
      ) : null}
    </div>
  );
}
