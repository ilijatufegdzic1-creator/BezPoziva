type SlotConfirmModalProps = {
  serviceName: string;
  dateLabel: string;
  slot: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export function SlotConfirmModal({
  serviceName,
  dateLabel,
  slot,
  onConfirm,
  onCancel,
}: SlotConfirmModalProps) {
  return (
    <div className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="animate-modal-panel w-full max-w-md rounded-3xl border border-[#a88432]/30 bg-[#161618] p-6 text-[#f5efe3] shadow-2xl">
        <h3 className="text-xl font-semibold">Potvrdi termin</h3>
        <p className="mt-3 text-[#b7b0a1]">
          {serviceName}
          <br />
          {dateLabel}
          <br />
          u {slot}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-[#a88432]/30 px-4 py-3 text-sm transition hover:border-[#d7b867]"
          >
            Odustani
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-full bg-[#d7b867] px-4 py-3 text-sm font-medium text-[#141416] transition hover:bg-[#ebcb77]"
          >
            Potvrdi
          </button>
        </div>
      </div>
    </div>
  );
}
