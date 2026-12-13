"use client";

import { useMemo, useState } from "react";
import type { RescheduleOptions } from "@/app/admin/actions/appointments";
import {
  type Appointment,
  type Service,
  DAY_FULL,
  MONTH_FULL,
  addCalendarDays,
  appointmentDurationMinutes,
  earliestCalendarMonthStart,
  formatTime,
  isMonthBefore,
  monthPartsFromDateKey,
  serviceDurationFor,
  toDateKey,
  todayInSalon,
  weekdayInSalon,
  weekStartMonday,
} from "@/lib/booking";
import {
  buildDayGrid,
  EMPTY_STAFF_SCHEDULE,
  formatGap,
  type StaffSchedule,
  summarizeDay,
  termsLabel,
} from "@/lib/day-grid";
import { staffColorResolver } from "@/lib/staff-colors";
import { AdminAppointmentDialog } from "@/components/AdminAppointmentDialog";
import { AdminDayAgenda } from "@/components/AdminDayAgenda";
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

/** "list" and "grid" are the user's pick; "auto" follows the space there is. */
type ViewMode = "auto" | "list" | "grid";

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

const dayTitle = (dateKey: string) => {
  const { month, day } = dateParts(dateKey);
  const dayName = capitalizeWord(DAY_FULL[weekdayInSalon(dateKey)] ?? "");
  return `${dayName}, ${day}. ${MONTH_FULL[month] ?? ""}`;
};

/** "14–20. decembar", or "28. dec – 3. jan" across two months. */
const weekTitle = (weekStart: string) => {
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

const staffName = (employees: EmployeeRef[], staffId: string | null) =>
  employees.find((item) => item.id === staffId)?.name ?? "Prvi slobodni";

const ICON_BUTTON_BASE =
  "size-9 shrink-0 items-center justify-center rounded-lg border border-accent-muted/40 text-muted transition hover:bg-accent-muted/20 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-muted";
const ICON_BUTTON = `inline-flex ${ICON_BUTTON_BASE}`;
// On a phone the week strip already steps through days, so these stay hidden
// until the day pane is wide enough.
const DAY_STEP_BUTTON = `hidden @md/day:inline-flex ${ICON_BUTTON_BASE}`;

const CHIP_ON = "border-accent bg-accent-muted/20 text-foreground";
const CHIP_OFF =
  "border-accent-muted/40 text-muted hover:bg-accent-muted/20 hover:text-foreground";

const TAB_ON = "bg-accent-muted/25 text-foreground";
const TAB_OFF = "text-muted hover:text-foreground";
// With several employees and no pick yet: the list in a narrow day pane, the
// grid in a wide one. The tabs follow the same container query as the views.
const TAB_LIST_AUTO =
  "bg-accent-muted/25 text-foreground @xl/day:bg-transparent @xl/day:text-muted @xl/day:hover:text-foreground";
const TAB_GRID_AUTO =
  "text-muted hover:text-foreground @xl/day:bg-accent-muted/25 @xl/day:text-foreground";

const CHEVRON_TURN = {
  down: "",
  up: "rotate-180",
  left: "rotate-90",
  right: "-rotate-90",
};

function Chevron({ direction }: { direction: keyof typeof CHEVRON_TURN }) {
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
  isToday,
  isSelected,
  disabled = false,
  onSelect,
}: {
  dateKey: string;
  count: number;
  isToday: boolean;
  isSelected: boolean;
  disabled?: boolean;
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
      className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-lg border px-0.5 py-1.5 transition disabled:cursor-not-allowed disabled:opacity-40 @4xl:min-h-11 @4xl:py-1 ${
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
      <span className="mt-0.5 h-3.5 text-[11px] font-medium leading-[0.875rem] text-accent-text">
        {count > 0 ? count : null}
      </span>
    </button>
  );
}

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
  const earliestKey = earliestCalendarMonthStart();
  const earliestMonth = monthPartsFromDateKey(earliestKey);
  const [{ year, month }, setView] = useState(() => monthPartsFromDateKey(today));
  const [selectedDate, setSelectedDate] = useState(today);
  // Phones show one week until the month is asked for; wide screens always
  // show the month.
  const [monthOpen, setMonthOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("auto");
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
  const colorFor = useMemo(() => staffColorResolver(employees), [employees]);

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

  /** Appointments on the selected day, per employee (for the filter chips). */
  const dayCountByStaff = useMemo(() => {
    const next = new Map<string, number>();
    for (const item of appointments) {
      if (!item.staffId || toDateKey(new Date(item.startTime)) !== selectedDate) {
        continue;
      }
      next.set(item.staffId, (next.get(item.staffId) ?? 0) + 1);
    }
    return next;
  }, [appointments, selectedDate]);

  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const weekStart = weekStartMonday(selectedDate);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addCalendarDays(weekStart, index)),
    [weekStart],
  );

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
  const summary = useMemo(() => (grid ? summarizeDay(grid) : null), [grid]);
  const closed = schedule.closedDays.includes(selectedDate);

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

  /** Picks a day and brings the month view along with it. */
  const selectDate = (dateKey: string) => {
    if (dateKey < earliestKey) return;
    setSelectedDate(dateKey);
    setView(monthPartsFromDateKey(dateKey));
    setDetailsId(null);
    setMonthOpen(false);
  };

  const canGoBack = (days: number) =>
    addCalendarDays(selectedDate, -days) >= earliestKey;

  const pickStaff = (employeeId: string | null) => {
    setStaffFilterId(employeeId);
    setDetailsId(null);
  };

  const multi = (grid?.columns.length ?? 0) > 1;
  const responsive = viewMode === "auto" && multi;
  const showList = viewMode !== "grid";
  const showGrid = viewMode === "grid" || responsive;

  const summaryText = closed
    ? "Salon ne radi ovaj dan"
    : !summary || summary.appointments === 0
      ? "Nema rezervacija"
      : `${termsLabel(summary.appointments)}${
          !multi && summary.freeMinutes > 0
            ? `, slobodno ${formatGap(summary.freeMinutes)}`
            : ""
        }`;

  const currentYear = dateParts(today).year;

  return (
    <div className="@container min-w-0">
      <div className="@4xl:grid @4xl:grid-cols-[19rem_minmax(0,1fr)] @4xl:items-start @4xl:gap-8">
        <section aria-label="Kalendar" className="min-w-0 @4xl:sticky @4xl:top-6">
          {monthOpen ? null : (
            <div className="mb-3 flex items-center justify-between gap-3 @4xl:hidden">
              <button
                type="button"
                onClick={() => selectDate(addCalendarDays(selectedDate, -7))}
                disabled={!canGoBack(7)}
                aria-label="Prethodna nedelja"
                className={ICON_BUTTON}
              >
                <Chevron direction="left" />
              </button>
              <h3 className="min-w-0 text-center text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setMonthOpen(true)}
                  aria-expanded={false}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1.5 transition hover:bg-accent-muted/20"
                >
                  <span className="truncate">{weekTitle(weekStart)}</span>
                  <Chevron direction="down" />
                </button>
              </h3>
              <button
                type="button"
                onClick={() => selectDate(addCalendarDays(selectedDate, 7))}
                aria-label="Sledeća nedelja"
                className={ICON_BUTTON}
              >
                <Chevron direction="right" />
              </button>
            </div>
          )}

          <div
            className={`mb-3 items-center justify-between gap-3 ${
              monthOpen ? "flex" : "hidden @4xl:flex"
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
                className="inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1.5 transition hover:bg-accent-muted/20 @4xl:hidden"
              >
                <span className="truncate">{monthTitle(year, month, currentYear)}</span>
                <Chevron direction="up" />
              </button>
              <span className="hidden @4xl:inline">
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
            <div className="grid min-w-0 grid-cols-7 gap-1 @4xl:hidden">
              {weekDays.map((dateKey) => (
                <DayCell
                  key={dateKey}
                  dateKey={dateKey}
                  count={counts.get(dateKey) ?? 0}
                  isToday={dateKey === today}
                  isSelected={dateKey === selectedDate}
                  disabled={dateKey < earliestKey}
                  onSelect={selectDate}
                />
              ))}
            </div>
          )}

          <div
            className={`min-w-0 grid-cols-7 gap-1 ${
              monthOpen ? "grid" : "hidden @4xl:grid"
            }`}
          >
            {cells.map((dateKey, index) =>
              dateKey ? (
                <DayCell
                  key={dateKey}
                  dateKey={dateKey}
                  count={counts.get(dateKey) ?? 0}
                  isToday={dateKey === today}
                  isSelected={dateKey === selectedDate}
                  onSelect={selectDate}
                />
              ) : (
                <div key={`empty-${index}`} />
              ),
            )}
          </div>
        </section>

        <section
          aria-label="Termini za izabrani dan"
          className="@container/day mt-5 min-w-0 border-t border-accent-muted/20 pt-5 @4xl:mt-0 @4xl:border-t-0 @4xl:pt-0"
        >
          <div className="flex items-center justify-between gap-3">
            <p
              role="heading"
              aria-level={2}
              className="min-w-0 text-lg font-semibold leading-tight"
            >
              {dayTitle(selectedDate)}
            </p>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => selectDate(addCalendarDays(selectedDate, -1))}
                disabled={!canGoBack(1)}
                aria-label="Prethodni dan"
                className={DAY_STEP_BUTTON}
              >
                <Chevron direction="left" />
              </button>
              <button
                type="button"
                onClick={() => selectDate(today)}
                aria-pressed={selectedDate === today}
                className={`h-9 rounded-lg border px-3 text-sm transition ${
                  selectedDate === today ? CHIP_ON : CHIP_OFF
                }`}
              >
                Danas
              </button>
              <button
                type="button"
                onClick={() => selectDate(addCalendarDays(selectedDate, 1))}
                aria-label="Sledeći dan"
                className={DAY_STEP_BUTTON}
              >
                <Chevron direction="right" />
              </button>
            </div>
          </div>

          <div className="mt-2 flex min-h-9 items-center justify-between gap-3">
            <p className="min-w-0 text-sm text-muted">{summaryText}</p>
            {grid ? (
              <div
                role="group"
                aria-label="Prikaz dana"
                className="inline-flex shrink-0 rounded-lg border border-accent-muted/40 p-0.5 text-sm"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-pressed={responsive ? undefined : showList}
                  className={`rounded-md px-3 py-1 transition ${
                    responsive ? TAB_LIST_AUTO : showList ? TAB_ON : TAB_OFF
                  }`}
                >
                  Lista
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-pressed={responsive ? undefined : showGrid}
                  className={`rounded-md px-3 py-1 transition ${
                    responsive ? TAB_GRID_AUTO : showGrid ? TAB_ON : TAB_OFF
                  }`}
                >
                  Raspored
                </button>
              </div>
            ) : null}
          </div>

          {showStaffFilter ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => pickStaff(null)}
                aria-pressed={staffFilterId === null}
                className={`rounded-full border px-3 py-1.5 text-sm transition ${
                  staffFilterId === null ? CHIP_ON : CHIP_OFF
                }`}
              >
                Svi
              </button>
              {employees.map((employee) => {
                const count = dayCountByStaff.get(employee.id) ?? 0;
                return (
                  <button
                    key={employee.id}
                    type="button"
                    onClick={() => pickStaff(employee.id)}
                    aria-pressed={staffFilterId === employee.id}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${
                      staffFilterId === employee.id ? CHIP_ON : CHIP_OFF
                    }`}
                  >
                    <span
                      aria-hidden
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: colorFor(employee.id) }}
                    />
                    <span className="truncate">{employee.name}</span>
                    {count > 0 ? (
                      <span className="text-xs tabular-nums text-muted">{count}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="mt-4">
            {grid ? (
              <>
                {showList ? (
                  <div className={responsive ? "@xl/day:hidden" : undefined}>
                    <AdminDayAgenda
                      dateKey={selectedDate}
                      grid={grid}
                      services={services}
                      showStaff={multi}
                      colorFor={colorFor}
                      onOpen={(appointment) => setDetailsId(appointment.id)}
                    />
                  </div>
                ) : null}
                {showGrid ? (
                  <div className={responsive ? "hidden @xl/day:block" : undefined}>
                    <AdminDayGrid
                      dateKey={selectedDate}
                      grid={grid}
                      services={services}
                      colorFor={colorFor}
                      showStaffColors={multi}
                      onOpen={(appointment) => setDetailsId(appointment.id)}
                    />
                  </div>
                ) : null}
              </>
            ) : closed ? null : (
              <p className="rounded-xl border border-dashed border-accent-muted/30 px-4 py-3 text-sm text-muted">
                Niko ne radi ovaj dan i nema rezervacija.
              </p>
            )}
          </div>
        </section>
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
