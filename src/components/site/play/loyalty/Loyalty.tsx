import type { CSSProperties } from "react";
import { GiftIcon } from "@/components/LoyaltyCard";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import { loyaltyRuleLines, stampsWord } from "@/lib/loyalty";
import css from "./loyalty.module.css";

const LABEL =
  "Primer iz admina: na kartici klijenta pečati se pune jedan za drugim, a kad se skupi svih deset, piše da je nagrada spremna.";

/** The program of the demo salon. The keyframes count on ten stamps. */
const GOAL = 10;
const REWARD = "Besplatan manikir";
const RULES = loyaltyRuleLines({ moneyPerPoint: 2000, currency: "RSD", endsOn: "" });

/** What the client's card in the admin says with none, one, two… stamps still missing. */
const PROGRESS = Array.from({ length: GOAL + 1 }, (_, filled) => {
  const missing = GOAL - filled;
  return missing ? `Još ${missing} ${stampsWord(missing)} do nagrade` : "Nagrada spremna";
});

/** Ten stamps land one after another and the line under them counts down. */
export function Loyalty() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="rounded-2xl bg-glow/70 p-4">
        <div className="grid grid-cols-5 gap-2 text-sm font-semibold tabular-nums">
          {Array.from({ length: GOAL }, (_, index) => {
            const mark = index === GOAL - 1 ? <GiftIcon /> : index + 1;
            return (
              <span
                key={index}
                className="relative grid aspect-square place-items-center rounded-full border border-accent-muted text-muted"
              >
                {mark}
                <span
                  style={{ "--i": index } as CSSProperties}
                  className={`site-anim absolute -inset-[1.5px] grid place-items-center rounded-full bg-accent text-on-accent ${css.stamp}`}
                >
                  {mark}
                </span>
              </span>
            );
          })}
        </div>

        <div className="mt-3 h-6 overflow-hidden text-base font-semibold leading-6">
          <div className={`site-anim whitespace-nowrap ${css.progress}`}>
            {PROGRESS.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
        <p className="text-sm">{REWARD}</p>
        {RULES.map((line) => (
          <p key={line} className="mt-1 text-xs text-muted">
            {line}
          </p>
        ))}
      </div>
    </MiniPlay>
  );
}
