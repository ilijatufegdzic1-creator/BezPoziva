"use client";

import { useCallback, useRef, useState } from "react";
import {
  getReservationsCalendar,
  getRescheduleSlots,
  rescheduleAppointment,
  type RescheduleOptions,
  updateAppointmentDuration,
  updateAppointmentStatus,
  type ReservationsCalendarData,
} from "@/app/admin/actions/appointments";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminReservationsCalendar } from "@/components/AdminReservationsCalendar";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import {
  withMovedAppointment,
  withoutAppointment,
  withResizedAppointment,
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
  const [appointments, setAppointments] = useState<Appointment[]>(
    initial?.appointments ?? [],
  );
  const [employees, setEmployees] = useState<Array<{ id: string; name: string }>>(
    initial?.employees ?? [],
  );
  const [services, setServices] = useState<Service[]>(initial?.services ?? []);
  const [schedule, setSchedule] = useState<StaffSchedule>(
    initial?.schedule ?? EMPTY_STAFF_SCHEDULE,
  );
  const [message, setMessage] = useState(loadError);
  const [messageTone, setMessageTone] = useState<"error" | "success">(
    loadError ? "error" : "success",
  );
  const [loaded, setLoaded] = useState(Boolean(initial) || Boolean(loadError));

  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    try {
      const data = await getReservationsCalendar();
      // A newer reload started meanwhile; its result wins.
      if (seq !== loadSeq.current) return;
      setAppointments(data.appointments);
      setEmployees(data.employees);
      setServices(data.services);
      setSchedule(data.schedule);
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

  const handleDuration = async (id: string, minutes: number) => {
    const result = await updateAppointmentDuration(id, minutes);
    if (!result.ok) return result;
    setMessageTone("success");
    setMessage("Trajanje je sačuvano.");
    setAppointments((current) => withResizedAppointment(current, id, minutes));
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
          onLoadSlots={getRescheduleSlots}
          onReschedule={handleReschedule}
          onUpdateDuration={handleDuration}
        />
      )}

      {message ? (
        <p
          className={`mt-4 rounded-xl border p-4 text-sm ${
            messageTone === "success"
              ? "border-green-400/30 bg-green-400/10 text-green-100"
              : "border-red-400/30 bg-red-400/10 text-red-200"
          }`}
        >
          {message}
        </p>
      ) : null}
    </AdminPageFrame>
  );
}
