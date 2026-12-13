"use client";

import { BusyButton } from "@/components/BusyButton";
import { Dialog } from "@/components/Dialog";

export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Potvrdi",
  cancelLabel = "Odustani",
  onConfirm,
  onCancel,
}: {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void | boolean | Promise<void | boolean>;
  onCancel: () => void;
}) {
  return (
    <Dialog
      onClose={onCancel}
      labelledBy="confirm-dialog-title"
      role="alertdialog"
      closeOnBackdropClick
      backdropClassName="animate-modal-backdrop fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
      className="animate-modal-panel w-full max-w-sm rounded-3xl border border-accent-muted/30 bg-surface p-6 text-foreground shadow-2xl"
    >
      <h3
        id="confirm-dialog-title"
        className="text-lg font-semibold leading-snug"
      >
        {title}
      </h3>
      {description ? (
        <p className="mt-2 text-sm text-muted">{description}</p>
      ) : null}
      <div className="mt-5 grid gap-2">
        <BusyButton
          onClick={onConfirm}
          className="w-full rounded-full bg-accent px-4 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
        >
          {confirmLabel}
        </BusyButton>
        <button
          type="button"
          onClick={onCancel}
          autoFocus
          className="w-full rounded-full border border-accent-muted/30 px-4 py-3 text-sm transition hover:border-accent"
        >
          {cancelLabel}
        </button>
      </div>
    </Dialog>
  );
}
