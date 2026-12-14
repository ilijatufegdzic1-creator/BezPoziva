"use client";

import { useMemo, useState } from "react";
import type {
  RescheduleDayResult,
  RescheduleOptions,
} from "@/app/admin/actions/appointments";
import {
  type Appointment,
  type Service,
  addCalendarDays,
  earliestCalendarMonthStart,
  toDateKey,
  todayInSalon,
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
import {
  AdminCalendarPicker,
  Chevron,
  ICON_BUTTON_BASE,
  dayTitle,
} from "@/components/AdminCalendarPicker";
import { AdminDayAgenda } from "@/components/AdminDayAgenda";
import { AdminDayGrid } from "@/components/AdminDayGrid";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { RescheduleModal } from "@/components/RescheduleModal";

type EmployeeRef = { id: string; name: string };

type AdminReservationsCalendarProps = {
  appointments: Appointment[];
  employees: EmployeeRef[];
  services: Service[];
  schedule?: StaffSchedule;
  /** Show only this employee (the employee's own page): no staff filter. */
  focusEmployeeId?: string | null;
  onCancel: (id: string) => void;
  onNoShow: (id: string) => void;
  onLoadDay: (appointmentId: string, dateKey: string) => Promise<RescheduleDayResult>;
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

const staffName = (employees: EmployeeRef[], staffId: string | null) =>
  employees.find((item) => item.id === staffId)?.name ?? "Prvi slobodni";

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

export function AdminReservationsCalendar({
  appointments,
  employees,
  services,
  schedule = EMPTY_STAFF_SCHEDULE,
  focusEmployeeId = null,
  onCancel,
  onNoShow,
  onLoadDay,
  onReschedule,
  onUpdateDuration,
}: AdminReservationsCalendarProps) {
  const today = todayInSalon();
  const earliestKey = earliestCalendarMonthStart();
  const [selectedDate, setSelectedDate] = useState(today);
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

  const selectDate = (dateKey: string) => {
    if (dateKey < earliestKey) return;
    setSelectedDate(dateKey);
    setDetailsId(null);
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

  return (
    <div className="@container/cal min-w-0">
      <div className="@4xl:grid @4xl:grid-cols-[19rem_minmax(0,1fr)] @4xl:items-start @4xl:gap-8">
        <section aria-label="Kalendar" className="min-w-0 @4xl:sticky @4xl:top-6">
          <AdminCalendarPicker
            today={today}
            selectedDate={selectedDate}
            minDate={earliestKey}
            counts={counts}
            onSelect={selectDate}
          />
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
          appointment={rescheduleAppointment}
          services={services}
          onLoadDay={onLoadDay}
          onConfirm={(dateKey, slot, options) =>
            onReschedule(rescheduleAppointment.id, dateKey, slot, options)
          }
          onClose={() => setRescheduleId(null)}
        />
      ) : null}
    </div>
  );
}
