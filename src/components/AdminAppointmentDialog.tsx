"use client";

import {
  type Appointment,
  type Service,
  appointmentDurationMinutes,
  appointmentServiceLabel,
  canMarkNoShow,
  formatTime,
} from "@/lib/booking";
import { Dialog } from "@/components/Dialog";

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
}: {
  appointment: Appointment;
  services: Service[];
  /** Null hides the employee line (only one employee is shown anyway). */
  staffLabel: string | null;
  onClose: () => void;
  onReschedule: () => void;
  onNoShow: () => void;
  onCancel: () => void;
}) {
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
              className="flex shrink-0 flex-col items-center gap-1 rounded-2xl border border-accent-muted/40 px-4 py-3 text-sm font-medium transition hover:bg-accent-muted/20"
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

        {canMarkNoShow(appointment.startTime, appointment.status) ? (
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={onNoShow} className={ACTION}>
              Nije se pojavio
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
