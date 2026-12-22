import type { CSSProperties } from "react";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import { STACK } from "@/components/site/flow";
import css from "./no-gaps.module.css";

const LABEL =
  "Primer: kad se termini nude na pola sata, ostaju dve rupe od 15 minuta. Uz pravilo Bez rupa novi termini se naslone na zakazane.";

/** The part of the day that is shown, in minutes from midnight. */
const FROM = 9 * 60;
const TO = 13 * 60 + 30;

const span = (start: number, end: number): CSSProperties => ({
  left: `${((start - FROM) / (TO - FROM)) * 100}%`,
  width: `${((end - start) / (TO - FROM)) * 100}%`,
});

/**
 * The day of the example in the admin („Primer: šta klijent vidi“): taken
 * 09:00–09:45 and 13:00–14:00, a service of 45 minutes. The times are what
 * sampleSlots offers next to them under each rule.
 */
const TAKEN = [
  [540, 585],
  [780, 840],
] as const;
const GAPS = [
  [585, 600],
  [765, 780],
] as const;
const NEW = [
  { start: 585, before: "10:00", after: "09:45", move: css.earlier },
  { start: 735, before: "12:00", after: "12:15", move: css.later },
] as const;

const Swap = ({ before, after }: { before: string; after: string }) => (
  <span className={STACK}>
    <span className={`site-anim opacity-0 ${css.before}`}>{before}</span>
    <span className={`site-anim ${css.after}`}>{after}</span>
  </span>
);

/** Two bookings slide against the taken ones and the gaps close. */
export function NoGaps() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="rounded-2xl bg-glow/70 p-4">
        <div className="relative grid grid-cols-2 rounded-full bg-on-accent p-1 text-center text-sm font-semibold">
          <span className={`site-anim absolute inset-y-1 left-1/2 right-1 rounded-full bg-surface ${css.pill}`} />
          <span className={`site-anim relative py-1.5 ${css.ruleOff}`}>Na pola sata</span>
          <span className={`site-anim relative py-1.5 text-background ${css.ruleOn}`}>Bez rupa</span>
        </div>

        <div className="relative mt-4 h-14 overflow-hidden rounded-lg bg-on-accent">
          {GAPS.map(([start, end]) => (
            <span
              key={start}
              style={span(start, end)}
              className={`site-anim absolute inset-y-0 opacity-0 ${css.gap}`}
            />
          ))}
          {TAKEN.map(([start, end]) => (
            <span key={start} style={span(start, end)} className="absolute inset-y-0 p-0.5">
              <span className="block h-full rounded-md bg-foreground/25" />
            </span>
          ))}
          {NEW.map(({ start, before, after, move }) => (
            <span
              key={start}
              style={span(start, start + 45)}
              className={`site-anim absolute inset-y-0 p-0.5 ${move}`}
            >
              <span className="flex h-full items-center justify-center rounded-md bg-surface text-[0.6875rem] font-semibold md:text-xs tabular-nums text-background">
                <Swap before={before} after={after} />
              </span>
            </span>
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-xs tabular-nums text-muted">
          <span>09:00</span>
          <span>13:30</span>
        </div>

        <p className="mt-2 text-base font-semibold">
          <Swap before="Dve rupe od 15 minuta" after="Nijedna rupa" />
        </p>
      </div>
    </MiniPlay>
  );
}
