"use client";

import { useState } from "react";
import {
  type Appointment,
  type Service,
  appointmentDurationMinutes,
  appointmentServiceIds,
  appointmentServiceLabel,
  canMarkNoShow,
  combinedDuration,
  formatTime,
  MAX_APPOINTMENT_DURATION,
  MIN_APPOINTMENT_DURATION,
} from "@/lib/booking";
import { Dialog } from "@/components/Dialog";
import { SaveButton } from "@/components/SaveButton";

type SaveResult = Promise<{ ok: true } | { ok: false; error: string }>;

const defaultDurationMinutes = (
  services: Service[],
  appointment: Appointment,
) =>
  combinedDuration(
    appointmentServiceIds(appointment)
      .map((id) => services.find((item) => item.id === id))
      .filter((item): item is Service => Boolean(item)),
  );

function AppointmentDurationEditor({
  appointment,
  defaultMinutes,
  onSave,
}: {
  appointment: Appointment;
  defaultMinutes: number;
  onSave: (appointmentId: string, minutes: number) => SaveResult;
}) {
  const current = appointmentDurationMinutes(
    appointment.startTime,
    appointment.endTime,
  );
  const [minutes, setMinutes] = useState(String(current || defaultMinutes));
  const [error, setError] = useState("");

  const save = async (raw: string) => {
    const value = Number.parseInt(raw, 10);
    if (
      !Number.isInteger(value) ||
      value < MIN_APPOINTMENT_DURATION ||
      value > MAX_APPOINTMENT_DURATION ||
      value % 5 !== 0
    ) {
      setError("Unesite trajanje od 15 do 480 minuta, u koracima od 5.");
      return false;
    }
    const result = await onSave(appointment.id, value);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError("");
    return true;
  };

  return (
    <div className="mt-4">
      <label
        htmlFor={`duration-${appointment.id}`}
        className="mb-1.5 block text-sm text-muted"
      >
        Trajanje (min)
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={`duration-${appointment.id}`}
          type="number"
          min={MIN_APPOINTMENT_DURATION}
          max={MAX_APPOINTMENT_DURATION}
          step={5}
          value={minutes}
          onChange={(event) => setMinutes(event.target.value)}
          className="w-24 rounded-lg border border-accent-muted/40 bg-background px-3 py-1 text-sm"
        />
        <SaveButton
          onClick={() => save(minutes)}
          className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
        />
      </div>
      {defaultMinutes > 0 && defaultMinutes !== current ? (
        <button
          type="button"
          onClick={() => {
            setMinutes(String(defaultMinutes));
            void save(String(defaultMinutes));
          }}
          className="mt-2 text-xs text-muted transition hover:text-accent-text"
        >
          Usluga: {defaultMinutes} min — vrati
        </button>
      ) : null}
      {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
    </div>
  );
}

/** Everything about one booked appointment, opened from the day grid. */
export function AdminAppointmentDialog({
  appointment,
  services,
  staffLabel,
  onClose,
  onReschedule,
  onNoShow,
  onCancel,
  onUpdateDuration,
}: {
  appointment: Appointment;
  services: Service[];
  /** Null hides the employee line (only one employee is shown anyway). */
  staffLabel: string | null;
  onClose: () => void;
  onReschedule: () => void;
  onNoShow: () => void;
  onCancel: () => void;
  onUpdateDuration: (appointmentId: string, minutes: number) => SaveResult;
}) {
  const start = new Date(appointment.startTime);
  const end = new Date(appointment.endTime);
  const confirmed = appointment.status === "confirmed";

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

        <div className="mt-4 grid gap-1 text-sm">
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
          {appointment.note ? (
            <p className="text-muted">Napomena: {appointment.note}</p>
          ) : null}
        </div>

        {confirmed ? (
          <AppointmentDurationEditor
            key={`${appointment.id}-${appointment.endTime}`}
            appointment={appointment}
            defaultMinutes={defaultDurationMinutes(services, appointment)}
            onSave={onUpdateDuration}
          />
        ) : null}

        {canMarkNoShow(appointment.startTime, appointment.status) ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {confirmed ? (
              <button
                type="button"
                onClick={onReschedule}
                className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
              >
                Pomeri termin
              </button>
            ) : null}
            <button
              type="button"
              onClick={onNoShow}
              className="rounded-lg border border-red-400/40 px-3 py-1 text-sm hover:bg-red-400/20"
            >
              Nije se pojavio
            </button>
            {confirmed ? (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg border border-red-400/40 px-3 py-1 text-sm hover:bg-red-400/20"
              >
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
