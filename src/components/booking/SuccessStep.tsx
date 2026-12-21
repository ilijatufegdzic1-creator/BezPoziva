"use client";

import { displayPrice } from "@/lib/booking";

type SuccessStepProps = {
  selectedName: string;
  selectedStaffLabel: string;
  selectedDateLabel: string;
  confirmedSlot: string;
  /** What the booked services cost together; empty when no price is set. */
  price?: string;
  /** The salon confirms at once: nothing is left to wait for. */
  confirmed?: boolean;
  onNewBooking: () => void;
  onExit: () => void;
};

export function SuccessStep({
  selectedName,
  selectedStaffLabel,
  selectedDateLabel,
  confirmedSlot,
  price = "",
  confirmed = false,
  onNewBooking,
  onExit,
}: SuccessStepProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      {/* The request went out: a ring closes and the tick is drawn in it. */}
      <svg
        viewBox="0 0 56 56"
        fill="none"
        aria-hidden
        className="mb-5 size-14 text-accent-text"
      >
        <circle
          className="draw-stroke"
          pathLength={1}
          cx="28"
          cy="28"
          r="25"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          transform="rotate(-90 28 28)"
          style={{ animationDuration: "0.5s", animationDelay: "0.15s" }}
        />
        <path
          className="draw-stroke"
          pathLength={1}
          d="M17.5 29 24.5 36 38.5 21"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ animationDelay: "0.55s" }}
        />
      </svg>
      <p className="text-muted">
        {confirmed
          ? "Termin je potvrđen. Potvrda Vam stiže na email."
          : "Salon će potvrditi termin. Kad ga potvrdi, stiže Vam email."}
      </p>
      <div className="mt-6 w-full max-w-sm rounded-2xl border border-accent-muted/25 bg-surface px-4 py-4 text-left text-sm">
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
        {price ? (
          <p className="mt-1">
            <span className="text-muted">Cena: </span>
            {displayPrice(price)}
          </p>
        ) : null}
        <p className="mt-3 text-xs text-muted">
          {confirmed ? "Potvrđeno." : "Čeka potvrdu salona."}
        </p>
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
