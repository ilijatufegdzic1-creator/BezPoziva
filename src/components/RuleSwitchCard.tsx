"use client";

import type { ReactNode } from "react";
import { AccentSwitch } from "@/components/AccentSwitch";

type Stepper = {
  /** Read before the number, e.g. „Najkasnije“. */
  before: string;
  /** Read after it, e.g. „h pre termina“. */
  after: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

/**
 * One rule in the settings: what it does in a sentence, its switch, and,
 * while it is on, the one number it needs. Both save as they change.
 */
export function RuleSwitchCard({
  title,
  description,
  checked,
  disabled = false,
  onToggle,
  stepper,
  children,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: (checked: boolean) => void;
  stepper?: Stepper;
  children?: ReactNode;
}) {
  const stepButton =
    "grid size-9 place-items-center rounded-full border border-accent-muted/40 text-lg leading-none transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <section
      className={`rounded-xl border border-accent-muted/25 bg-surface p-4 sm:p-5 ${
        disabled ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
        <span className={disabled ? "pointer-events-none" : ""}>
          <AccentSwitch checked={checked} onChange={onToggle} label={title} />
        </span>
      </div>

      {checked && stepper ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-accent-muted/20 pt-4 text-sm">
          <span className="text-muted">{stepper.before}</span>
          <span className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Smanji"
              disabled={disabled || stepper.value <= stepper.min}
              onClick={() => stepper.onChange(stepper.value - 1)}
              className={stepButton}
            >
              −
            </button>
            <span
              aria-live="polite"
              className="min-w-8 text-center text-base font-semibold tabular-nums"
            >
              {stepper.value}
            </span>
            <button
              type="button"
              aria-label="Povećaj"
              disabled={disabled || stepper.value >= stepper.max}
              onClick={() => stepper.onChange(stepper.value + 1)}
              className={stepButton}
            >
              +
            </button>
          </span>
          <span className="text-muted">{stepper.after}</span>
        </div>
      ) : null}

      {checked && children ? (
        <div className="mt-4 border-t border-accent-muted/20 pt-4">{children}</div>
      ) : null}
    </section>
  );
}
