"use client";

import {
  type Appointment,
  type Service,
  appointmentDurationMinutes,
  appointmentServiceLabel,
  canMarkNoShow,
  formatTime,
} from "@/lib/booking";
import { useState } from "react";
import { ButtonSpinner } from "@/components/BusyButton";
import { Dialog } from "@/components/Dialog";
import { errorText } from "@/lib/error-text";

/** What assigning an employee answers; `conflict` may be assigned anyway. */
export type AssignStaffResult =
  | { ok: true }
  | { ok: false; error: string; conflict?: boolean };

const ACTION =
  "flex-1 rounded-xl border border-danger/40 px-3 py-2.5 text-base transition hover:bg-danger/20";

/**
 * Everything about one booked appointment, opened from the day grid. Nothing
 * is changed here: the edit button opens the window that moves the appointment
 * and sets its length.
 */
export function AdminAppointmentDialog({
  appointment,
  services,
  staffLabel,
  onClose,
  onReschedule,
  onNoShow,
  onCancel,
  staffOptions = [],
  onAssignStaff,
}: {
  appointment: Appointment;
  services: Service[];
  /** Null hides the employee line (only one employee is shown anyway). */
  staffLabel: string | null;
  onClose: () => void;
  onReschedule: () => void;
  onNoShow: () => void;
  onCancel: () => void;
  /** Who could take an appointment that has no employee yet. */
  staffOptions?: Array<{ id: string; name: string }>;
  /**
   * Gives the appointment to an employee; `allowOverlap` after the owner has
   * seen that it overlaps another one. Without it nobody can be picked here.
   */
  onAssignStaff?: (
    staffId: string,
    allowOverlap: boolean,
  ) => Promise<AssignStaffResult>;
}) {
  const [staffChoice, setStaffChoice] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState("");
  // The employee picked overlaps another appointment: the next tap assigns anyway.
  const [assignOverlap, setAssignOverlap] = useState(false);
  const canAssign =
    Boolean(onAssignStaff) &&
    !appointment.staffId &&
    staffOptions.length > 0 &&
    (appointment.status === "confirmed" || appointment.status === "completed");

  const assign = async () => {
    if (!onAssignStaff || !staffChoice || assigning) return;
    setAssigning(true);
    try {
      const result = await onAssignStaff(staffChoice, assignOverlap);
      if (result.ok) return;
      setAssignError(result.error);
      setAssignOverlap(result.conflict === true);
    } catch (error) {
      setAssignError(errorText(error, "Dodela nije uspela."));
    } finally {
      setAssigning(false);
    }
  };

  const start = new Date(appointment.startTime);
  const end = new Date(appointment.endTime);
  const confirmed = appointment.status === "confirmed";
  const minutes = appointmentDurationMinutes(
    appointment.startTime,
    appointment.endTime,
  );

  return (
    <Dialog
      onClose={onClose}
      labelledBy="appointment-title"
      closeOnBackdropClick
      backdropClassName="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overscroll-none bg-black/70 p-4"
      className="animate-modal-panel flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-accent-muted/30 bg-surface text-foreground shadow-2xl"
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted">
              {formatTime(start)} – {formatTime(end)}
            </p>
            <h3 id="appointment-title" className="mt-1 text-xl font-semibold">
              {appointmentServiceLabel(services, appointment)}
            </h3>
          </div>
          {confirmed ? (
            <span className="shrink-0 rounded-full border border-accent/40 bg-accent-muted/20 px-2 py-0.5 text-[11px] font-medium text-accent">
              Potvrđeno
            </span>
          ) : appointment.status === "completed" ? (
            <span className="shrink-0 rounded-full border border-accent-muted/30 bg-background px-2 py-0.5 text-[11px] font-medium text-muted">
              Završeno
            </span>
          ) : null}
        </div>

        <div className="mt-4 flex items-start gap-3">
          <div className="grid min-w-0 flex-1 gap-1 text-sm">
            <p className="font-medium">{appointment.clientName}</p>
            {staffLabel ? <p className="text-muted">Kod: {staffLabel}</p> : null}
            {appointment.phone ? (
              <p className="text-muted">
                Tel:{" "}
                <a
                  href={`tel:${appointment.phone}`}
                  className="transition hover:text-accent-text"
                >
                  {appointment.phone}
                </a>
              </p>
            ) : null}
            {appointment.email ? (
              <p className="break-all text-muted">Email: {appointment.email}</p>
            ) : null}
            {minutes > 0 ? (
              <p className="text-muted">Trajanje: {minutes} min</p>
            ) : null}
            {appointment.note ? (
              <p className="text-muted">Napomena: {appointment.note}</p>
            ) : null}
          </div>
          {confirmed ? (
            <button
              type="button"
              onClick={onReschedule}
              aria-label="Izmeni termin"
              // The one filled button here, so it is found at a glance.
              className="flex shrink-0 flex-col items-center gap-1 rounded-2xl bg-accent px-4 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
                <path
                  d="M4 20h4L19.3 8.7a1.9 1.9 0 0 0 0-2.7L18 4.7a1.9 1.9 0 0 0-2.7 0L4 16v4Z"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path d="m13.5 6.5 4 4" stroke="currentColor" strokeWidth="1.7" />
              </svg>
              Izmeni
            </button>
          ) : null}
        </div>

        {canAssign ? (
          <div className="mt-5 rounded-2xl border border-accent-muted/30 p-3">
            <label className="grid gap-1 text-xs text-muted">
              Zaposleni još nije izabran
              <select
                value={staffChoice}
                onChange={(event) => {
                  setStaffChoice(event.target.value);
                  setAssignError("");
                  setAssignOverlap(false);
                }}
                className="rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground"
              >
                <option value="">Izaberite zaposlenog</option>
                {staffOptions.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.name}
                  </option>
                ))}
              </select>
            </label>
            {assignError ? (
              <p role="alert" className="mt-2 text-sm">
                {assignError}
              </p>
            ) : null}
            <button
              type="button"
              disabled={!staffChoice || assigning}
              onClick={() => void assign()}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-success/40 px-3 py-2.5 text-base transition hover:bg-success/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {assigning ? (
                <ButtonSpinner />
              ) : assignOverlap ? (
                "Dodeli svejedno"
              ) : (
                "Dodeli"
              )}
            </button>
          </div>
        ) : null}

        {canMarkNoShow(appointment.startTime, appointment.status) ? (
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={onNoShow} className={ACTION}>
              Nije došao
            </button>
            {confirmed ? (
              <button type="button" onClick={onCancel} className={ACTION}>
                Otkaži termin
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="border-t border-accent-muted/20 p-4">
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-full border border-accent-muted/30 px-4 py-2.5 text-sm transition hover:border-accent"
        >
          Zatvori
        </button>
      </div>
    </Dialog>
  );
}
