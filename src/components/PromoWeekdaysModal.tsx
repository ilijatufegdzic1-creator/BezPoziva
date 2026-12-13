"use client";

import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { INITIAL_HOURS } from "@/lib/booking";

type PromoWeekdaysModalProps = {
  initialDays: number[];
  onConfirm: (days: number[]) => void;
  onClose: () => void;
};

export function PromoWeekdaysModal({
  initialDays,
  onConfirm,
  onClose,
}: PromoWeekdaysModalProps) {
  const [selected, setSelected] = useState<number[]>(() => [...initialDays]);

  const toggle = (day: number) => {
    setSelected((current) =>
      current.includes(day)
        ? current.filter((item) => item !== day)
        : [...current, day].sort((a, b) => a - b),
    );
  };

  return (
    <Dialog
      onClose={onClose}
      labelledBy="promo-weekdays-title"
      className="animate-modal-panel w-full max-w-md rounded-3xl border border-accent-muted/30 bg-surface p-6 text-foreground shadow-2xl"
    >
      <h3 id="promo-weekdays-title" className="text-xl font-semibold">
        Dani popusta
      </h3>
      <p className="mt-2 text-sm text-muted">
        Izaberite dane u nedelji kada važi ova promo cena.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {INITIAL_HOURS.map((item) => {
          const active = selected.includes(item.day);
          return (
            <button
              type="button"
              key={item.day}
              onClick={() => toggle(item.day)}
              className={`rounded-xl border px-3 py-3 text-left text-sm transition ${
                active
                  ? "border-accent bg-accent-muted/20 text-foreground"
                  : "border-accent-muted/30 bg-background text-muted hover:border-accent"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-accent-muted/30 px-4 py-3 text-sm transition hover:border-accent"
        >
          Odustani
        </button>
        <button
          type="button"
          disabled={selected.length === 0}
          onClick={() => onConfirm(selected)}
          className="rounded-full bg-accent px-4 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          Potvrdi
        </button>
      </div>
    </Dialog>
  );
}
