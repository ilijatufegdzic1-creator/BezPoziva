"use client";

type SuccessStepProps = {
  selectedName: string;
  selectedStaffLabel: string;
  selectedDateLabel: string;
  confirmedSlot: string;
  onNewBooking: () => void;
  onExit: () => void;
};

export function SuccessStep({
  selectedName,
  selectedStaffLabel,
  selectedDateLabel,
  confirmedSlot,
  onNewBooking,
  onExit,
}: SuccessStepProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <p className="text-muted">
        Salon će potvrditi termin. Hvala na rezervaciji.
      </p>
      <div className="mt-6 w-full max-w-sm rounded-2xl border border-accent-muted/25 bg-surface/80 px-4 py-4 text-left text-sm">
        {selectedName ? (
          <p>
            <span className="text-muted">Usluga: </span>
            {selectedName}
          </p>
        ) : null}
        {selectedStaffLabel && selectedStaffLabel !== "Prvi slobodni" ? (
          <p className="mt-1">
            <span className="text-muted">Zaposleni: </span>
            {selectedStaffLabel}
          </p>
        ) : null}
        {selectedDateLabel ? (
          <p className="mt-1">
            <span className="text-muted">Datum: </span>
            {selectedDateLabel}
          </p>
        ) : null}
        {confirmedSlot ? (
          <p className="mt-1">
            <span className="text-muted">Vreme: </span>
            {confirmedSlot}
          </p>
        ) : null}
        <p className="mt-3 text-xs text-muted">Čeka potvrdu salona.</p>
      </div>
      <div className="mt-8 grid w-full max-w-sm gap-3">
        <button
          type="button"
          onClick={onNewBooking}
          className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
        >
          Nova rezervacija
        </button>
        <button
          type="button"
          onClick={onExit}
          className="rounded-full border border-accent-muted/30 px-6 py-3 text-sm transition hover:border-accent"
        >
          Nazad na početak
        </button>
      </div>
    </div>
  );
}
