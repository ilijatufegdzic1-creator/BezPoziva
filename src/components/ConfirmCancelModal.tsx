import { BusyButton } from "@/components/BusyButton";
import { Dialog } from "@/components/Dialog";

type ConfirmCancelModalProps = {
  title?: string;
  message?: string;
  confirmLabel?: string;
  /** The way out; named after what is kept when the question is about losing something. */
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
};

export function ConfirmCancelModal({
  title = "Da li sigurno želiš ovo?",
  message = "Ovaj termin će biti otkazan.",
  confirmLabel = "Otkaži",
  cancelLabel = "Odustani",
  onConfirm,
  onClose,
}: ConfirmCancelModalProps) {
  return (
    <Dialog
      onClose={onClose}
      labelledBy="confirm-cancel-title"
      role="alertdialog"
      className="animate-modal-panel w-full max-w-md rounded-3xl border border-accent-muted/30 bg-surface p-6 text-foreground shadow-2xl"
    >
      <h3 id="confirm-cancel-title" className="text-xl font-semibold">
        {title}
      </h3>
      <p className="mt-3 text-muted">{message}</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-accent-muted/30 px-4 py-3 text-sm transition hover:border-accent"
        >
          {cancelLabel}
        </button>
        <BusyButton
          onClick={onConfirm}
          className="rounded-full border border-danger/40 px-4 py-3 text-sm font-medium transition hover:bg-danger/20"
        >
          {confirmLabel}
        </BusyButton>
      </div>
    </Dialog>
  );
}
