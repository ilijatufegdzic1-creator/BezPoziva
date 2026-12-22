import { MiniPlay } from "@/components/site/play/MiniPlay";
import { discountLabel } from "@/lib/booking";
import css from "./promo.module.css";

/** The promotion of the demo salon, as its clients see it. */
const DEAL = {
  words: "Zimska nega do kraja februara",
  service: "Piling lica + maska",
  minutes: 40,
  original: "3.200 RSD",
  current: "2.600 RSD",
};

const LABEL = `Primer promocije: ${DEAL.service}, stara cena ${DEAL.original} je precrtana, a nova je ${DEAL.current}.`;

/** The full price is struck out and steps back for the new one. */
export function Promo() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="rounded-2xl bg-glow/70 p-4">
        <p className="rounded-xl bg-surface px-3.5 py-2.5 text-sm font-medium text-background">{DEAL.words}</p>
        <div className="mt-2 rounded-xl bg-on-accent px-3.5 py-3">
          <p className="text-base font-semibold">{DEAL.service}</p>
          <p className="mt-1 flex items-center gap-2 text-xs text-muted">
            {DEAL.minutes} min
            <span
              className={`site-anim rounded-full border border-accent-muted/60 px-2 py-0.5 text-foreground ${css.badge}`}
            >
              {discountLabel(DEAL.current, DEAL.original)}
            </span>
          </p>
          <p className="mt-2 flex items-baseline gap-2 whitespace-nowrap tabular-nums">
            <span className={`site-anim relative text-sm text-muted ${css.original}`}>
              {DEAL.original}
              <span className={`site-anim absolute inset-x-0 top-1/2 h-[1.5px] bg-current ${css.strike}`} />
            </span>
            <span className={`site-anim text-2xl font-semibold leading-8 text-accent ${css.current}`}>
              {DEAL.current}
            </span>
          </p>
        </div>
      </div>
    </MiniPlay>
  );
}
