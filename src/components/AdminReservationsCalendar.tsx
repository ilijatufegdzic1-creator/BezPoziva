"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type {
  NewAppointmentInput,
  RescheduleDayResult,
  RescheduleOptions,
} from "@/app/admin/actions/appointments";
import { searchClients } from "@/app/admin/actions/clients";
import {
  type Appointment,
  type Service,
  CANCEL_APPOINTMENT_LABELS,
  addCalendarDays,
  appointmentServiceIds,
  cancelQuestion,
  earliestCalendarMonthStart,
  toDateKey,
  todayInSalon,
} from "@/lib/booking";
import {
  buildDayGrid,
  EMPTY_STAFF_SCHEDULE,
  formatGap,
  type MinuteRange,
  type StaffSchedule,
  summarizeDay,
  termsLabel,
} from "@/lib/day-grid";
import {
  type CalendarView,
  saveCalendarView,
  useNarrowScreen,
  useSavedCalendarView,
} from "@/lib/calendar-view-store";
import {
  type CalendarDayState,
  type CalendarRange,
  weekRange,
} from "@/lib/calendar-range";
import { staffColorResolver } from "@/lib/staff-colors";
import { useSalonNow } from "@/lib/use-salon-now";
import {
  AdminAppointmentDialog,
  type AssignStaffResult,
} from "@/components/AdminAppointmentDialog";
import type { NewAppointmentResult } from "@/components/AdminNewAppointmentDialog";
import {
  AdminCalendarPicker,
  Chevron,
  ICON_BUTTON_BASE,
  dayTitle,
} from "@/components/AdminCalendarPicker";
import { AdminDayAgenda } from "@/components/AdminDayAgenda";
import { AdminDayGrid } from "@/components/AdminDayGrid";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { onIdle } from "@/lib/idle";

// The two big windows open on a tap, so their code stays out of the page's
// first download. It is fetched once the page is idle, so the first tap does
// not wait for it.
const loadNewAppointmentDialog = () =>
  import("@/components/AdminNewAppointmentDialog").then(
    (mod) => mod.AdminNewAppointmentDialog,
  );
const loadRescheduleModal = () =>
  import("@/components/RescheduleModal").then((mod) => mod.RescheduleModal);
const AdminNewAppointmentDialog = dynamic(loadNewAppointmentDialog);
const RescheduleModal = dynamic(loadRescheduleModal);

/** An archived one is still named on the days that passed. */
type EmployeeRef = { id: string; name: string; archived?: boolean };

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
  /** Which employee does which service, for the new-appointment form. */
  employeeServices?: Array<{ employeeId: string; serviceId: string }>;
  /** Writes in a new appointment; without it nothing can be added here. */
  onCreate?: (input: NewAppointmentInput) => Promise<NewAppointmentResult>;
  /**
   * Gives a confirmed appointment that has no employee to one; without it
   * the appointment's window offers no choice.
   */
  onAssignStaff?: (
    appointmentId: string,
    staffId: string,
    allowOverlap: boolean,
  ) => Promise<AssignStaffResult>;
  /** Whether `appointments` holds a day already. */
  dayState: (dateKey: string) => CalendarDayState;
  /** Days about to be shown, to be read if they are not here yet. */
  onNeedDays: (days: CalendarRange) => void;
};

/** "list" and "grid" are the user's pick; "auto" follows the space there is. */

const staffName = (employees: EmployeeRef[], staffId: string | null) =>
  employees.find((item) => item.id === staffId)?.name ?? "Prvi slobodni";

// On a phone the week strip already steps through days, so these stay hidden
// until the day pane is wide enough.
const DAY_STEP_BUTTON = `hidden @md/day:inline-flex ${ICON_BUTTON_BASE}`;

const CHIP_ON = "border-accent bg-accent-muted/20 text-foreground";
const CHIP_OFF =
  "border-accent-muted/40 text-muted hover:bg-accent-muted/20 hover:text-foreground";

const TAB_ON = "text-foreground";
const TAB_OFF = "text-muted hover:text-foreground";
// The marker behind the picked tab: over "Lista", or one column to the right
// over "Raspored". It slides when the pick changes.
const TAB_MARKER =
  "pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-md bg-accent-muted/25 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const MARKER_LIST = "translate-x-0";
const MARKER_GRID = "translate-x-full";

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
  employeeServices = [],
  onCreate,
  onAssignStaff,
  dayState,
  onNeedDays,
}: AdminReservationsCalendarProps) {
  const today = todayInSalon();
  const now = useSalonNow();
  const [newAppointment, setNewAppointment] = useState<{
    date: string;
    start: number | null;
    staffId: string | null;
  } | null>(null);
  const earliestKey = earliestCalendarMonthStart();
  useEffect(
    () =>
      onIdle(() => {
        void loadNewAppointmentDialog().catch(() => {});
        void loadRescheduleModal().catch(() => {});
      }),
    [],
  );
  const [selectedDate, setSelectedDate] = useState(today);
  const savedView = useSavedCalendarView();
  const narrow = useNarrowScreen();
  const [staffFilterId, setStaffFilterId] = useState<string | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [noShowId, setNoShowId] = useState<string | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const rescheduleAppointment = rescheduleId
    ? (appointments.find((item) => item.id === rescheduleId) ?? null)
    : null;

  const working = useMemo(
    () => employees.filter((item) => !item.archived),
    [employees],
  );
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

  // Somebody archived can be picked only on a day with appointments of theirs.
  const filterStaff = employees.filter(
    (item) =>
      !item.archived || dayCountByStaff.has(item.id) || item.id === staffFilterId,
  );
  const showStaffFilter = filterStaff.length > 1 && !focusEmployeeId;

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
  // The form picks its own day, so the button is always there; free stretches
  // offer a new appointment only where one can still go.
  const canAdd =
    Boolean(onCreate) &&
    selectedDate >= today &&
    !closed &&
    (!focusEmployeeId || working.some((item) => item.id === focusEmployeeId));
  const selectedState = dayState(selectedDate);

  /** Opens the new-appointment form, from the button or a free stretch. */
  const openNew = (range: MinuteRange | null, columnId: string | null) => {
    const staffId =
      [columnId, shownEmployeeId].find((id) =>
        working.some((item) => item.id === id),
      ) ?? null;
    let start = range?.start ?? null;
    // A free stretch that began earlier today starts now, not in the past.
    if (
      range &&
      start !== null &&
      selectedDate === now.dateKey &&
      start < now.minutes &&
      range.end > now.minutes
    ) {
      start = Math.ceil(now.minutes / 5) * 5;
    }
    setDetailsId(null);
    setNewAppointment({ date: selectedDate, start, staffId });
  };
  const addFromList = canAdd
    ? (range: MinuteRange) => openNew(range, grid?.columns[0]?.id ?? null)
    : undefined;
  const addFromGrid = canAdd ? openNew : undefined;

  // Looked up live so the dialog follows edits (duration) and closes itself
  // once the appointment is gone (cancelled, no-show).
  const detailsAppointment = detailsId
    ? appointments.find((item) => item.id === detailsId) ?? null
    : null;
  // Who does every service of that appointment: the choice for one that has
  // no employee yet. Without the links everybody is offered.
  const detailsStaffOptions =
    detailsAppointment && !detailsAppointment.staffId
      ? working.filter((employee) =>
          employeeServices.length === 0
            ? true
            : appointmentServiceIds(detailsAppointment).every((serviceId) =>
                employeeServices.some(
                  (link) =>
                    link.employeeId === employee.id &&
                    link.serviceId === serviceId,
                ),
              ),
        )
      : [];

  const selectDate = (dateKey: string) => {
    if (dateKey < earliestKey) return;
    setSelectedDate(dateKey);
    setDetailsId(null);
    onNeedDays(weekRange(dateKey));
  };

  const canGoBack = (days: number) =>
    addCalendarDays(selectedDate, -days) >= earliestKey;

  const pickStaff = (employeeId: string | null) => {
    setStaffFilterId(employeeId);
    setDetailsId(null);
  };

  const multi = (grid?.columns.length ?? 0) > 1;
  // The view picked on this device stays. With no pick yet, a phone and a
  // single employee open on "Lista", several employees on "Raspored".
  const resolvedView: CalendarView =
    savedView ??
    (!narrow && working.length > 1 && !focusEmployeeId ? "grid" : "list");
  const showList = resolvedView === "list";
  const showGrid = resolvedView === "grid";

  // Who is on time off (odmor) that day; with one person shown the name is known.
  const away = (grid?.columns ?? []).filter((column) => column.timeOff);
  const awayText =
    away.length === 0
      ? ""
      : multi
        ? ` · na odmoru: ${away.map((column) => column.name).join(", ")}`
        : " · na odmoru";
  const loadedText = closed
    ? "Salon ne radi ovaj dan"
    : `${
        !summary || summary.appointments === 0
          ? "Nema rezervacija"
          : `${termsLabel(summary.appointments)}${
              !multi && summary.freeMinutes > 0
                ? `, slobodno ${formatGap(summary.freeMinutes)}`
                : ""
            }`
      }${awayText}`;
  // An empty day is called empty only once its appointments are here.
  const summaryText =
    selectedState === "ready"
      ? loadedText
      : selectedState === "loading"
        ? "Učitavam termine…"
        : "";

  return (
    <div className="@container/cal min-w-0">
      <div>
        <section aria-label="Kalendar" className="min-w-0">
          <AdminCalendarPicker
            today={today}
            selectedDate={selectedDate}
            minDate={earliestKey}
            counts={counts}
            wideMonth={false}
            onSelect={selectDate}
            onShowDays={onNeedDays}
          />
        </section>

        <section
          aria-label="Termini za izabrani dan"
          className="@container/day mt-5 min-w-0 border-t border-accent-muted/20 pt-5"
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
              {onCreate ? (
                <button
                  type="button"
                  onClick={() => openNew(null, null)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="size-4"
                  >
                    <path d="M10 4v12M4 10h12" />
                  </svg>
                  Novi termin
                </button>
              ) : null}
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
            <p role="status" className="min-w-0 text-sm text-muted">
              {summaryText}
            </p>
            {grid ? (
              <div
                role="group"
                aria-label="Prikaz dana"
                className="relative inline-grid shrink-0 grid-cols-2 rounded-lg border bg-surface border-accent-muted/40 p-0.5 text-sm"
              >
                <span
                  aria-hidden
                  className={`${TAB_MARKER} ${
                    showGrid ? MARKER_GRID : MARKER_LIST
                  }`}
                />
                <button
                  type="button"
                  onClick={() => saveCalendarView("list")}
                  aria-pressed={showList}
                  className={`relative rounded-md px-3 py-1 transition ${
                    showList ? TAB_ON : TAB_OFF
                  }`}
                >
                  Lista
                </button>
                <button
                  type="button"
                  onClick={() => saveCalendarView("grid")}
                  aria-pressed={showGrid}
                  className={`relative rounded-md px-3 py-1 transition ${
                    showGrid ? TAB_ON : TAB_OFF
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
              {filterStaff.map((employee) => {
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
            {selectedState === "loading" ? (
              <AdminSkeleton rows={3} />
            ) : selectedState === "failed" ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger-tint px-4 py-3 text-sm text-danger">
                <p>Termini za ovaj dan nisu učitani.</p>
                <button
                  type="button"
                  onClick={() => onNeedDays(weekRange(selectedDate))}
                  className="h-9 rounded-lg border border-current px-3 transition hover:opacity-80"
                >
                  Pokušaj ponovo
                </button>
              </div>
            ) : grid ? (
              <>
                {showList ? (
                  <div>
                    <AdminDayAgenda
                      dateKey={selectedDate}
                      grid={grid}
                      services={services}
                      showStaff={multi}
                      colorFor={colorFor}
                      onOpen={(appointment) => setDetailsId(appointment.id)}
                      onAdd={addFromList}
                    />
                  </div>
                ) : null}
                {showGrid ? (
                  <div>
                    <AdminDayGrid
                      dateKey={selectedDate}
                      grid={grid}
                      services={services}
                      colorFor={colorFor}
                      showStaffColors={multi}
                      onOpen={(appointment) => setDetailsId(appointment.id)}
                      onAdd={addFromGrid}
                    />
                  </div>
                ) : null}
              </>
            ) : closed ? null : (
              <p className="rounded-xl border bg-surface border-dashed border-accent-muted/30 px-4 py-3 text-sm text-muted">
                Niko ne radi ovaj dan i nema rezervacija.
              </p>
            )}
          </div>
        </section>
      </div>

      {detailsAppointment ? (
        <AdminAppointmentDialog
          key={detailsAppointment.id}
          appointment={detailsAppointment}
          services={services}
          staffLabel={
            showStaffFilter &&
            staffFilterId === null &&
            // One still without an employee offers the choice instead.
            (detailsAppointment.staffId || !onAssignStaff)
              ? staffName(employees, detailsAppointment.staffId)
              : null
          }
          staffOptions={detailsStaffOptions}
          onAssignStaff={
            onAssignStaff
              ? async (staffId, allowOverlap) => {
                  const result = await onAssignStaff(
                    detailsAppointment.id,
                    staffId,
                    allowOverlap,
                  );
                  if (result.ok) setDetailsId(null);
                  return result;
                }
              : undefined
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
        />
      ) : null}
      {cancelId ? (
        <ConfirmCancelModal
          title={cancelQuestion(
            appointments.find((item) => item.id === cancelId),
          )}
          {...CANCEL_APPOINTMENT_LABELS}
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
          title="Klijent nije došao?"
          message="Termin se upisuje kao propušten i vidi se u kartonu klijenta."
          confirmLabel="Nije došao"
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
      {newAppointment && onCreate ? (
        <AdminNewAppointmentDialog
          initialDate={newAppointment.date}
          initialStart={newAppointment.start}
          initialStaffId={newAppointment.staffId}
          employees={
            focusEmployeeId
              ? working.filter((item) => item.id === focusEmployeeId)
              : working
          }
          services={services.filter((item) => !item.archived)}
          employeeServices={employeeServices}
          schedule={schedule}
          appointments={appointments}
          dayState={dayState}
          onNeedDays={onNeedDays}
          colorFor={colorFor}
          onSearchClients={searchClients}
          onSave={async (input) => {
            const result = await onCreate(input);
            // Show the day it went to.
            if (result.ok) selectDate(input.date);
            return result;
          }}
          onClose={() => setNewAppointment(null)}
        />
      ) : null}
    </div>
  );
}
