"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createAdminAppointment,
  getCalendarAppointmentsOnly,
  getRescheduleDay,
  type NewAppointmentInput,
  rescheduleAppointment,
  type RescheduleOptions,
  updateAppointmentStatus,
  type EmployeeAppointmentsData,
} from "@/app/admin/actions/appointments";
import { getWeekStats, type WeekStats } from "@/app/admin/actions/stats";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminReservationsCalendar } from "@/components/AdminReservationsCalendar";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import { PendingLink } from "@/components/PendingLink";
import { StatsDayPickerDialog } from "@/components/StatsDayPickerDialog";
import { StatsServiceList, StatsSummaryCards } from "@/components/StatsSummary";
import {
  withMovedAppointment,
  withoutAppointment,
} from "@/lib/appointments-local";
import {
  type Appointment,
  formatDayLabel,
  type Service,
} from "@/lib/booking";
import { EMPTY_STAFF_SCHEDULE, type StaffSchedule } from "@/lib/day-grid";

const dateButtonClass = (active: boolean) =>
  `rounded-full border px-4 py-2 text-sm transition ${
    active
      ? "border-accent bg-accent text-on-accent"
      : "border-accent-muted/30 bg-surface text-muted hover:border-accent hover:text-accent-text"
  }`;

function EmployeePeriodStats({ employeeId }: { employeeId: string }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [openPicker, setOpenPicker] = useState<"from" | "to" | null>(null);
  const [result, setResult] = useState<{
    key: string;
    stats: WeekStats | null;
    error: string;
  } | null>(null);
  const requestKey = from && to ? `${from}:${to}:${employeeId}` : "";
  const current = result?.key === requestKey ? result : null;
  const loading = Boolean(requestKey) && !current;
  const stats = current?.stats ?? null;
  const error = current?.error ?? "";

  const setRange = (nextFrom: string, nextTo: string) => {
    if (nextFrom && nextTo && nextFrom > nextTo) {
      setFrom(nextTo);
      setTo(nextFrom);
      return;
    }
    setFrom(nextFrom);
    setTo(nextTo);
  };

  const pickDate = (field: "from" | "to", dateKey: string) => {
    if (field === "from") setRange(dateKey, to);
    else setRange(from, dateKey);
    setOpenPicker(null);
  };

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;
    getWeekStats({ from, to, employeeId })
      .then((data) => {
        if (!cancelled) setResult({ key: requestKey, stats: data, error: "" });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setResult({
          key: requestKey,
          stats: null,
          error: error instanceof Error ? error.message : "Greška pri učitavanju.",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey, from, to, employeeId]);

  return (
    <div className="mt-4 rounded-2xl border border-accent-muted/20 bg-surface p-4">
      <h2 className="text-lg font-semibold">Statistika</h2>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="grid gap-1 text-sm">
          <span className="text-muted">Od</span>
          <button
            type="button"
            onClick={() =>
              setOpenPicker((current) => (current === "from" ? null : "from"))
            }
            className={dateButtonClass(openPicker === "from" || Boolean(from))}
          >
            {from ? formatDayLabel(from).date : "Izaberi dan"}
          </button>
        </div>
        <div className="grid gap-1 text-sm">
          <span className="text-muted">Do</span>
          <button
            type="button"
            onClick={() =>
              setOpenPicker((current) => (current === "to" ? null : "to"))
            }
            className={dateButtonClass(openPicker === "to" || Boolean(to))}
          >
            {to ? formatDayLabel(to).date : "Izaberi dan"}
          </button>
        </div>
      </div>
      {openPicker ? (
        <StatsDayPickerDialog
          title={openPicker === "from" ? "Od" : "Do"}
          selectedDay={openPicker === "from" ? from || null : to || null}
          onSelect={(dateKey) => pickDate(openPicker, dateKey)}
          onClose={() => setOpenPicker(null)}
        />
      ) : null}
      {from && to && loading ? (
        <div className="mt-3">
          <AdminSkeleton rows={3} />
        </div>
      ) : null}
      {from && to && !loading && error ? (
        <p className="mt-3 text-sm text-danger">{error}</p>
      ) : null}
      {from && to && !loading && stats ? (
        <>
          <StatsSummaryCards stats={stats} showTopService={false} />
          <StatsServiceList items={stats.byService} />
        </>
      ) : null}
    </div>
  );
}

export function EmployeeAppointmentsPage({
  employeeId,
  initial = null,
  loadError = "",
}: {
  employeeId: string;
  initial?: EmployeeAppointmentsData | null;
  loadError?: string;
}) {
  // Nothing on this page changes these, so they are read straight from what
  // the server sent. It sends the page anew when a demo guest's first change
  // moves them to their own copy of the salon, where every employee, service
  // and appointment has a new id: kept in state, the old ids would no longer
  // match the appointments read after the change.
  const name = initial?.employee.name ?? "";
  // The URL id can differ from the stored one (demo workspaces remap it).
  const focusId = initial?.employee.id ?? employeeId;
  const employees: Array<{ id: string; name: string }> =
    initial?.employees ?? [];
  const services: Service[] = initial?.services ?? [];
  const schedule: StaffSchedule = initial?.schedule ?? EMPTY_STAFF_SCHEDULE;
  const employeeServices = initial?.employeeServices ?? [];
  const [appointments, setAppointments] = useState<Appointment[]>(
    initial?.appointments ?? [],
  );
  // The appointments follow a page sent anew, so they change ids together
  // with the employees and services above.
  const [seenInitial, setSeenInitial] = useState(initial);
  if (seenInitial !== initial) {
    setSeenInitial(initial);
    if (initial) setAppointments(initial.appointments);
  }
  const [message, setMessage] = useState(loadError);
  const missing = initial === null && !loadError;
  const [loaded, setLoaded] = useState(Boolean(initial) || Boolean(loadError));

  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    try {
      // Only the appointments: the change is already on screen, and nothing
      // here edits the employee, the services or the working hours.
      const next = await getCalendarAppointmentsOnly(employeeId);
      // A newer reload started meanwhile; its result wins.
      if (seq !== loadSeq.current) return;
      setAppointments(next);
      setLoaded(true);
    } catch (error) {
      if (seq !== loadSeq.current) return;
      setMessage(error instanceof Error ? error.message : "Greška pri učitavanju.");
      setLoaded(true);
    }
  }, [employeeId]);

  const handleCancel = async (id: string) => {
    const result = await updateAppointmentStatus(id, "cancelled");
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setMessage("");
    setAppointments((current) => withoutAppointment(current, id));
    void load();
  };

  const handleNoShow = async (id: string) => {
    const result = await updateAppointmentStatus(id, "no_show");
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setMessage("");
    setAppointments((current) => withoutAppointment(current, id));
    void load();
  };

  const handleReschedule = async (
    id: string,
    dateKey: string,
    slot: string,
    options: RescheduleOptions,
  ) => {
    const result = await rescheduleAppointment(id, dateKey, slot, options);
    if (!result.ok) return result;
    setMessage("");
    setAppointments((current) =>
      withMovedAppointment(current, id, dateKey, slot, options.minutes),
    );
    void load();
    return { ok: true as const };
  };

  const handleCreate = async (input: NewAppointmentInput) => {
    const result = await createAdminAppointment(input);
    if (!result.ok) return result;
    setMessage("");
    setAppointments((current) => [...current, result.appointment]);
    void load();
    return { ok: true as const };
  };

  if (missing) {
    return (
      <AdminPageFrame title="Termini">
        <p className="text-sm text-muted">Zaposleni nije pronađen.</p>
        <PendingLink
          href="/admin/zaposleni"
          className="mt-4 inline-block rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text"
        >
          Nazad
        </PendingLink>
      </AdminPageFrame>
    );
  }

  return (
    <AdminPageFrame
      title="Rezervisani termini"
      subtitle={name || "Zaposleni"}
    >
      <PendingLink
        href={`/admin/zaposleni/${employeeId}`}
        className="mb-4 inline-block rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text"
      >
        Nazad
      </PendingLink>
      <EmployeePeriodStats employeeId={employeeId} />

      <div className="mt-8">
        {!loaded && !message ? (
          <AdminSkeleton rows={5} />
        ) : (
          <AdminReservationsCalendar
            appointments={appointments}
            employees={employees}
            services={services}
            schedule={schedule}
            focusEmployeeId={focusId}
            onCancel={(id) => void handleCancel(id)}
            onNoShow={(id) => void handleNoShow(id)}
            onLoadDay={getRescheduleDay}
            onReschedule={handleReschedule}
            employeeServices={employeeServices}
            onCreate={handleCreate}
          />
        )}
      </div>

      {message ? (
        <p className="mt-4 rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm">
          {message}
        </p>
      ) : null}
    </AdminPageFrame>
  );
}
