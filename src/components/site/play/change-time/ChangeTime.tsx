import { CheckIcon } from "@/components/site/CheckIcon";
import { STACK } from "@/components/site/flow";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import css from "./change-time.module.css";

const LABEL =
  "Primer: klijent traži da termin sa 11:30 pređe na 14:00. Kad salon potvrdi, 11:30 se precrta i važi 14:00.";

const ROW = "site-anim relative flex h-12 items-center rounded-lg px-3";
const TIME = "relative text-xl font-semibold tabular-nums";

/** The asked time takes the old one's place, but only once the salon confirms. */
export function ChangeTime() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="rounded-2xl bg-glow/70 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">Tvoj termin</span>
          <span className="text-xs text-muted">utorak, 22. decembar</span>
        </div>

        <div className="mt-3 grid gap-2">
          <div className={`${ROW} z-[1] justify-between bg-surface text-background ${css.asked}`}>
            <span
              className={`site-anim absolute inset-0 rounded-lg border-2 border-dashed border-accent opacity-0 ${css.waiting}`}
            />
            <span className={TIME}>14:00</span>
            <span className={`site-anim relative text-xs text-muted opacity-0 ${css.waiting}`}>
              Traženo vreme
            </span>
          </div>
          <div className={`${ROW} bg-on-accent/50 text-muted ${css.old}`}>
            <span className={TIME}>
              11:30
              <span
                className={`site-anim absolute -inset-x-1 top-1/2 h-0.5 origin-left rounded-full bg-accent ${css.strike}`}
              />
            </span>
          </div>
        </div>

        <p className={`mt-3 text-sm font-semibold ${STACK}`}>
          <span className={`site-anim flex items-center gap-1.5 opacity-0 ${css.before}`}>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            Promena čeka odgovor salona
          </span>
          <span className={`site-anim flex items-center gap-1.5 ${css.after}`}>
            <CheckIcon className="h-5 w-5 text-accent" />
            Termin je potvrđen
          </span>
        </p>
      </div>
    </MiniPlay>
  );
}
