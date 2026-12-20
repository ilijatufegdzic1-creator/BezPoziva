"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  assignReservationStaff,
  createAdminAppointment,
  getCalendarAppointmentsOnly,
  getRescheduleDay,
  type NewAppointmentInput,
  rescheduleAppointment,
  type RescheduleOptions,
  updateAppointmentStatus,
  type ReservationsCalendarData,
} from "@/app/admin/actions/appointments";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminReservationsCalendar } from "@/components/AdminReservationsCalendar";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import {
  withMovedAppointment,
  withoutAppointment,
} from "@/lib/appointments-local";
import { type Appointment, type Service } from "@/lib/booking";
import { EMPTY_STAFF_SCHEDULE, type StaffSchedule } from "@/lib/day-grid";

export function ReservationsPage({
  initial = null,
  loadError = "",
}: {
  initial?: ReservationsCalendarData | null;
  loadError?: string;
}) {
  const router = useRouter();
  const [appointments, setAppointments] = useState<Appointment[]>(
    initial?.appointments ?? [],
  );
  // Nothing on this page changes these, so they are read straight from what
  // the server sent. It sends the page anew when a demo guest's first change
  // moves them to their own copy of the salon, where every id is new.
  const employees: Array<{ id: string; name: string }> =
    initial?.employees ?? [];
  const services: Service[] = initial?.services ?? [];
  const schedule: StaffSchedule = initial?.schedule ?? EMPTY_STAFF_SCHEDULE;
  const employeeServices = initial?.employeeServices ?? [];
  // The appointments follow a page sent anew, so they change ids together
  // with the employees and services above.
  const [seenInitial, setSeenInitial] = useState(initial);
  if (seenInitial !== initial) {
    setSeenInitial(initial);
    if (initial) setAppointments(initial.appointments);
  }
  const [message, setMessage] = useState(loadError);
  const [messageTone, setMessageTone] = useState<"error" | "success">(
    loadError ? "error" : "success",
  );
  const [loaded, setLoaded] = useState(Boolean(initial) || Boolean(loadError));

  const loadSeq = useRef(0);

  // After a change only the appointments are read again: the change is
  // already on screen, this picks up what happened elsewhere meanwhile.
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    try {
      const next = await getCalendarAppointmentsOnly();
      // A newer reload started meanwhile; its result wins.
      if (seq !== loadSeq.current) return;
      setAppointments(next);
      setLoaded(true);
    } catch (error) {
      if (seq !== loadSeq.current) return;
      setMessageTone("error");
      setMessage(
        error instanceof Error ? error.message : "Greška pri učitavanju.",
      );
      setLoaded(true);
    }
  }, []);

  const handleCancel = async (id: string) => {
    const result = await updateAppointmentStatus(id, "cancelled");
    if (!result.ok) {
      setMessageTone("error");
      setMessage(result.error);
      return;
    }
    setMessageTone("success");
    setMessage("Termin je otkazan.");
    setAppointments((current) => withoutAppointment(current, id));
    void load();
  };

  const handleNoShow = async (id: string) => {
    const result = await updateAppointmentStatus(id, "no_show");
    if (!result.ok) {
      setMessageTone("error");
      setMessage(result.error);
      return;
    }
    setMessageTone("success");
    setMessage("Označeno: nije se pojavio.");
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
    setMessageTone("success");
    setMessage("Termin je pomeren.");
    setAppointments((current) =>
      withMovedAppointment(current, id, dateKey, slot, options.minutes),
    );
    void load();
    return { ok: true as const };
  };

  const handleAssignStaff = async (
    id: string,
    staffId: string,
    allowOverlap: boolean,
  ) => {
    const result = await assignReservationStaff(id, staffId, { allowOverlap });
    if (!result.ok) {
      return {
        ok: false as const,
        error: result.error,
        conflict: "conflict" in result && result.conflict === true,
      };
    }
    setMessageTone("success");
    setMessage(`Zaposleni je dodeljen: ${result.staffName}.`);
    setAppointments((current) =>
      current.map((item) => (item.id === id ? { ...item, staffId } : item)),
    );
    void load();
    // The menu counts it until an employee is picked.
    router.refresh();
    return { ok: true as const };
  };

  const handleCreate = async (input: NewAppointmentInput) => {
    const result = await createAdminAppointment(input);
    if (!result.ok) return result;
    setMessageTone("success");
    setMessage("Termin je upisan.");
    setAppointments((current) => [...current, result.appointment]);
    void load();
    return { ok: true as const };
  };

  return (
    <AdminPageFrame title="Rezervisani termini">
      {!loaded && !message ? (
        <AdminSkeleton rows={5} />
      ) : (
        <AdminReservationsCalendar
          appointments={appointments}
          employees={employees}
          services={services}
          schedule={schedule}
          onCancel={(id) => void handleCancel(id)}
          onNoShow={(id) => void handleNoShow(id)}
          onLoadDay={getRescheduleDay}
          onReschedule={handleReschedule}
          employeeServices={employeeServices}
          onCreate={handleCreate}
          onAssignStaff={handleAssignStaff}
        />
      )}

      {message ? (
        <p
          key={message}
          className={`settle-in mt-4 rounded-xl border p-4 text-sm ${
            messageTone === "success"
              ? "border-success/30 bg-success-tint text-success"
              : "border-danger/30 bg-danger-tint text-danger"
          }`}
        >
          {message}
        </p>
      ) : null}
    </AdminPageFrame>
  );
}
