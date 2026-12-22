import type { ReactNode } from "react";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import css from "./walk-in.module.css";

const LABEL =
  "Primer: dodirnete Novi termin, upišete ime i izaberete uslugu i vreme, i Jelena Marković je u slobodnom satu, od 11 do 12.";

const HOURS = ["10:00", "11:00", "12:00"];

/** An appointment as the schedule draws it: tinted, with a stripe on the left. */
const Block = ({ className, children }: { className: string; children: ReactNode }) => (
  <span
    className={`absolute inset-x-1 flex h-9 items-center rounded-lg border border-l-[3px] px-2 text-sm font-medium ${className}`}
  >
    {children}
  </span>
);

const TAKEN = "border-foreground/15 border-l-foreground/50 bg-foreground/10";

/** The new appointment is written in a short form and drops into the free hour. */
export function WalkIn() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="rounded-2xl bg-glow/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">uto 22. dec</span>
          <span
            className={`site-anim inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-sm font-medium text-on-accent ${css.button}`}
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M10 4v12M4 10h12" />
            </svg>
            Novi termin
          </span>
        </div>

        <div className="relative mt-3 flex rounded-lg bg-on-accent">
          <div className="w-12 shrink-0 text-xs tabular-nums text-muted">
            {HOURS.map((hour) => (
              <span key={hour} className="flex h-10 items-center justify-center">
                {hour}
              </span>
            ))}
          </div>
          <div className="relative flex-1 border-l border-accent-muted/25">
            <span className="absolute inset-x-0 top-10 h-10 border-y border-accent-muted/25" />
            <Block className={`top-0.5 ${TAKEN}`}>Ana Petrović</Block>
            <Block className={`top-[5.125rem] ${TAKEN}`}>Ivana Ilić</Block>
            <span
              className={`site-anim absolute inset-x-0 top-10 flex h-10 items-center justify-center text-xs text-muted opacity-0 ${css.free}`}
            >
              slobodno 1 h
            </span>
            <span className={`site-anim absolute inset-x-0 top-10 h-10 ${css.drop}`}>
              <span className="absolute inset-x-1 top-0.5 h-9 rounded-lg bg-on-accent" />
              <Block className="top-0.5 border-accent/40 border-l-accent bg-accent/20 font-semibold">
                Jelena Marković
              </Block>
            </span>
          </div>
          <div
            className={`site-anim absolute inset-0 flex flex-col justify-between rounded-lg border border-accent-muted/40 bg-on-accent p-2 opacity-0 ${css.form}`}
          >
            <div>
              <p className="text-xs text-muted">Ime klijenta</p>
              <p className="mt-0.5 flex h-8 items-center rounded-lg border border-accent-muted/50 px-2 text-sm font-medium">
                <span className={`site-anim ${css.name}`}>Jelena Marković</span>
              </p>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs leading-tight text-muted">
                Manikir gel lak
                <span className="block tabular-nums">11:00–12:00</span>
              </p>
              <span
                className={`site-anim flex h-8 shrink-0 items-center rounded-lg bg-surface px-3 text-sm font-medium text-background ${css.save}`}
              >
                Upiši termin
              </span>
            </div>
          </div>
        </div>
      </div>
    </MiniPlay>
  );
}
