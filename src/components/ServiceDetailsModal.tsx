"use client";

import { Dialog } from "@/components/Dialog";

type ServiceDetailsModalProps = {
  name: string;
  details: string;
  onClose: () => void;
};

export function ServiceDetailsModal({
  name,
  details,
  onClose,
}: ServiceDetailsModalProps) {
  return (
    <Dialog
      onClose={onClose}
      labelledBy="service-details-title"
      className="animate-modal-panel w-full max-w-md rounded-3xl border border-accent-muted/30 bg-surface p-6 text-foreground shadow-2xl"
    >
      <h3 id="service-details-title" className="text-xl font-semibold">
        {name}
      </h3>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted">
        {details}
      </p>
      <button
        type="button"
        onClick={onClose}
        className="mt-6 w-full rounded-full bg-accent px-4 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
      >
        Zatvori
      </button>
    </Dialog>
  );
}
