"use client";

import { Dialog } from "@/components/Dialog";

type FinalConfirmModalProps = {
  serviceName: string;
  staffLabel?: string;
  dateLabel: string;
  slot: string;
  clientName: string;
  phone: string;
  email: string;
  submitting?: boolean;
  confirmed?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function FinalConfirmModal({
  serviceName,
  staffLabel,
  dateLabel,
  slot,
  clientName,
  phone,
  email,
  submitting = false,
  confirmed = false,
  onConfirm,
  onCancel,
}: FinalConfirmModalProps) {
  const busy = submitting || confirmed;

  return (
    <Dialog
      onClose={onCancel}
      labelledBy="final-confirm-title"
      allowEscape={!busy}
      className="animate-modal-panel w-full max-w-md rounded-3xl border border-accent-muted/30 bg-surface p-6 text-foreground shadow-2xl"
    >
      <h3 id="final-confirm-title" className="text-xl font-semibold">
        Potvrdi zahtev
      </h3>
      <div className="mt-4 space-y-2 text-sm text-muted">
        <p>
          <span className="text-accent-text">Usluga:</span> {serviceName}
        </p>
        {staffLabel ? (
          <p>
            <span className="text-accent-text">Zaposleni:</span> {staffLabel}
          </p>
        ) : null}
        <p>
          <span className="text-accent-text">Termin:</span> {dateLabel}, {slot}
        </p>
        <p>
          <span className="text-accent-text">Ime:</span> {clientName}
        </p>
        <p>
          <span className="text-accent-text">Telefon:</span> {phone}
        </p>
        <p>
          <span className="text-accent-text">Email:</span> {email}
        </p>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-full border border-accent-muted/30 px-4 py-3 text-sm transition hover:border-accent disabled:opacity-50"
        >
          Odustani
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`rounded-full px-4 py-3 text-sm font-medium text-on-accent ${
            confirmed
              ? "btn-confirmed"
              : "bg-accent transition hover:bg-accent-hover disabled:opacity-50"
          }`}
        >
          {confirmed ? (
            "Potvrđeno"
          ) : submitting ? (
            <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            "Potvrdi"
          )}
        </button>
      </div>
    </Dialog>
  );
}
