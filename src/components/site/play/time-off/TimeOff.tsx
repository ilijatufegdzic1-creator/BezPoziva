import type { CSSProperties } from "react";
import { STACK } from "@/components/site/flow";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import css from "./time-off.module.css";

const LABEL =
  "Primer: Mila je na odmoru od 28. do 31. decembra, pa ti dani u kalendaru posive i klijenti ne mogu da ih izaberu kod nje.";

const WEEKDAYS = ["Pon", "Uto", "Sre", "Čet", "Pet", "Sub", "Ned"];
const DAYS = [21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 1, 2, 3];
const OFF = [28, 29, 30, 31];
/** The salon does not work on Sundays. */
const CLOSED = [27, 3];

/** Placed by hand, since the sweep lies over the same cells. */
const cell = (index: number): CSSProperties => ({
  gridColumn: (index % 7) + 1,
  gridRow: Math.floor(index / 7) + 1,
});

const DAY = "flex h-9 items-center justify-center rounded-lg text-sm tabular-nums";
const GREY = `${DAY} border border-muted/40 text-muted opacity-60`;
const OPEN = `${DAY} bg-on-accent font-semibold`;

/** The entered days are swept over in the calendar and stay grey. */
export function TimeOff() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="rounded-2xl bg-glow/70 p-4">
        <div className={`h-[3.25rem] items-center rounded-xl bg-on-accent px-3 text-sm ${STACK}`}>
          <span className={`site-anim text-muted opacity-0 ${css.empty}`}>Nema upisanog odmora.</span>
          <span className={`site-anim ${css.entry}`}>
            <span className="font-semibold">Mila</span>
            <span className="text-muted"> · </span>
            28. dec – 31. dec
            <span className="block text-xs text-muted">4 radna dana</span>
          </span>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-muted">
          {WEEKDAYS.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 grid-rows-2 gap-1">
          {DAYS.map((day, index) =>
            OFF.includes(day) ? (
              <span key={day} style={cell(index)} className={STACK}>
                <span className={GREY}>{day}</span>
                <span className={`site-anim opacity-0 ${OPEN} ${css.open}`}>{day}</span>
              </span>
            ) : (
              <span key={day} style={cell(index)} className={CLOSED.includes(day) ? GREY : OPEN}>
                {day}
              </span>
            ),
          )}
          {/* Moves in from the left while its days stay in place. */}
          <span className="col-span-4 col-start-1 row-start-2 overflow-hidden rounded-lg">
            <span className={`site-anim block overflow-hidden rounded-lg opacity-0 ${css.sweep}`}>
              <span className={`site-anim grid grid-cols-4 gap-1 bg-accent text-on-accent ${css.still}`}>
                {OFF.map((day) => (
                  <span key={day} className={`${DAY} font-semibold`}>
                    {day}
                  </span>
                ))}
              </span>
            </span>
          </span>
        </div>
      </div>
    </MiniPlay>
  );
}
