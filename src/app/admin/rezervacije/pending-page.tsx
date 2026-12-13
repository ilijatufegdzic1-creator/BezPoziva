"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  confirmReservation,
  getPendingReservations,
  updateAppointmentStatus,
  type PendingReservationsData,
} from "@/app/admin/actions/appointments";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import {
  type Appointment,
  type Service,
  appointmentServiceIds,
  appointmentServiceLabel,
  formatClosedDateLabel,
  formatTime,
  sortAppointmentsUpcomingFirst,
  toDateKey,
} from "@/lib/booking";

type EmployeeRef = { id: string; name: string };
type EmployeeService = { employeeId: string; serviceId: string };

const staffName = (employees: EmployeeRef[], staffId: string | null) =>
  employees.find((item) => item.id === staffId)?.name ?? "Prvi slobodni";

export function PendingReservationsPage({
  initial = null,
  loadError = "",
}: {
  initial?: PendingReservationsData | null;
  loadError?: string;
}) {
  const [appointments, setAppointments] = useState<Appointment[]>(
    initial ? sortAppointmentsUpcomingFirst(initial.appointments) : [],
  );
  const [employees, setEmployees] = useState<EmployeeRef[]>(
    initial?.employees ?? [],
  );
  const [services, setServices] = useState<Service[]>(initial?.services ?? []);
  const [employeeServices, setEmployeeServices] = useState<EmployeeService[]>(
    initial?.employeeServices ?? [],
  );
  const [staffChoice, setStaffChoice] = useState<Record<string, string>>({});
  const [message, setMessage] = useState(loadError);
  const [loaded, setLoaded] = useState(Boolean(initial) || Boolean(loadError));
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);

  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    try {
      const data = await getPendingReservations();
      // A newer reload started meanwhile; its result wins.
      if (seq !== loadSeq.current) return;
      setAppointments(sortAppointmentsUpcomingFirst(data.appointments));
      setEmployees(data.employees);
      setServices(data.services);
      setEmployeeServices(data.employeeServices);
      setLoaded(true);
    } catch (error) {
      if (seq !== loadSeq.current) return;
      setMessage(error instanceof Error ? error.message : "Greška pri učitavanju.");
      setLoaded(true);
    }
  }, []);

  const offeringByAppointment = useMemo(() => {
    const next = new Map<string, EmployeeRef[]>();
    for (const appointment of appointments) {
      const needed = appointmentServiceIds(appointment);
      const offering = employees.filter((employee) => {
        const offered = new Set(
          employeeServices
            .filter((link) => link.employeeId === employee.id)
            .map((link) => link.serviceId),
        );
        return needed.every((id) => offered.has(id));
      });
      next.set(appointment.id, offering);
    }
    return next;
  }, [appointments, employeeServices, employees]);

  const handleConfirm = async (item: Appointment) => {
    if (confirmingId || confirmedId) return;
    const staffId = item.staffId ?? staffChoice[item.id];
    setConfirmingId(item.id);
    try {
      const result = await confirmReservation(item.id, staffId);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setMessage("");
      setConfirmedId(item.id);
      setStaffChoice((current) => {
        const next = { ...current };
        delete next[item.id];
        return next;
      });
      // Keep the "confirmed" flash visible, then drop the row locally; the
      // reload only refreshes the rest of the list in the background.
      await new Promise((resolve) => window.setTimeout(resolve, 500));
      setAppointments((current) =>
        current.filter((entry) => entry.id !== item.id),
      );
      void load();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Potvrda nije uspela.",
      );
    } finally {
      setConfirmingId(null);
      setConfirmedId(null);
    }
  };

  const handleCancel = async (id: string) => {
    const result = await updateAppointmentStatus(id, "cancelled");
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setMessage("");
    setAppointments((current) => current.filter((entry) => entry.id !== id));
    void load();
  };

  return (
    <AdminPageFrame title="Rezervacije koje čekaju potvrdu">
        <div className="grid gap-3">
          {!loaded && !message ? (
            <AdminSkeleton rows={4} />
          ) : appointments.length === 0 ? (
            <p className="rounded-xl border border-accent-muted/20 p-3 text-sm text-muted">
              Nema rezervacija koje čekaju potvrdu.
            </p>
          ) : (
            appointments.map((item) => {
              const start = new Date(item.startTime);
              const end = new Date(item.endTime);
              const dateKey = toDateKey(start);
              const offering = offeringByAppointment.get(item.id) ?? [];
              const selectedStaff = item.staffId ?? staffChoice[item.id] ?? "";
              const showStaffChoice = employees.length > 1;
              const canConfirm = Boolean(
                item.staffId || selectedStaff || employees.length === 1,
              );

              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-accent-muted/20 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">
                      {formatTime(start)} – {formatTime(end)} ·{" "}
                      {appointmentServiceLabel(services, item)}
                    </p>
                    {item.clientRescheduleRequested ? (
                      <span className="rounded-full border border-accent/40 bg-accent-muted/20 px-2 py-0.5 text-[11px] font-medium text-accent-text">
                        Promena
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-muted">{formatClosedDateLabel(dateKey)}</p>
                  <p className="mt-1 text-muted">{item.clientName}</p>
                  <p className="text-muted">Tel: {item.phone}</p>
                  <p className="text-muted">Email: {item.email}</p>
                  {item.note ? (
                    <p className="text-muted">Napomena: {item.note}</p>
                  ) : null}
                  {showStaffChoice ? (
                    <p className="mt-1 text-muted">
                      Kod: {staffName(employees, item.staffId)}
                    </p>
                  ) : null}

                  {showStaffChoice && !item.staffId ? (
                    <label className="mt-3 grid gap-1 text-xs text-muted">
                      Zaposleni
                      <select
                        value={staffChoice[item.id] ?? ""}
                        onChange={(event) =>
                          setStaffChoice((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                        className="rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground"
                      >
                        <option value="">Izaberite zaposlenog</option>
                        {offering.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employee.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={
                        !canConfirm ||
                        Boolean(confirmingId) ||
                        Boolean(confirmedId)
                      }
                      onClick={() => void handleConfirm(item)}
                      className={`rounded-lg border px-3 py-1 text-sm disabled:cursor-not-allowed ${
                        confirmedId === item.id
                          ? "btn-confirmed"
                          : "border-green-400/40 transition hover:bg-green-400/20 disabled:opacity-40"
                      }`}
                    >
                      {confirmingId === item.id ? (
                        <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      ) : confirmedId === item.id ? (
                        "Potvrđeno"
                      ) : (
                        "Potvrdi"
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelId(item.id)}
                      className="rounded-lg border border-red-400/40 px-3 py-1 text-sm hover:bg-red-400/20"
                    >
                      Otkaži
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {message ? (
          <p className="mt-4 rounded-xl border border-accent-muted/20 p-4 text-sm">
            {message}
          </p>
        ) : null}
      {cancelId ? (
        <ConfirmCancelModal
          onClose={() => setCancelId(null)}
          onConfirm={() => {
            const id = cancelId;
            setCancelId(null);
            void handleCancel(id);
          }}
        />
      ) : null}
    </AdminPageFrame>
  );
}
