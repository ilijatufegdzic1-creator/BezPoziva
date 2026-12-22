import {
  LOYALTY_PHONE_NOTE,
  type LoyaltySettings,
  loyaltyRuleLines,
  stampsWord,
} from "@/lib/loyalty";

export function GiftIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="size-[58%]"
    >
      <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-5 0-5-5-2.5-4.5S12 7 12 7zm0 0c5 0 5-5 2.5-4.5S12 7 12 7z" />
    </svg>
  );
}

/**
 * The program in full: what a client opens from its row while booking (see
 * booking/OfferRows), and the preview in the admin. The salon's title and
 * text appear only when it wrote them; the stamps, the reward and the phone
 * note are always there.
 */
export function LoyaltyCard({
  settings,
  className,
}: {
  settings: Pick<
    LoyaltySettings,
    | "moneyPerPoint"
    | "currency"
    | "pointsGoal"
    | "reward"
    | "endsOn"
    | "title"
    | "text"
  >;
  className: string;
}) {
  const goal = settings.pointsGoal ?? 0;
  const reward = settings.reward.trim() || "Nagrada";
  const title = settings.title.trim();
  const text = settings.text.trim();
  return (
    <section
      aria-label="Program lojalnosti"
      className={`grid gap-3 ${className}`}
    >
      {title || text ? (
        <div className="min-w-0">
          {title ? (
            <h3 className="text-base font-semibold [overflow-wrap:anywhere]">
              {title}
            </h3>
          ) : null}
          {text ? (
            <p
              className={`text-sm whitespace-pre-wrap text-muted [overflow-wrap:anywhere] ${
                title ? "mt-1" : ""
              }`}
            >
              {text}
            </p>
          ) : null}
        </div>
      ) : null}

      {goal > 0 ? (
        <div
          role="img"
          aria-label={`${goal} ${stampsWord(goal)} do nagrade`}
          // Ten in a row at most, so twenty make two even rows.
          className="grid grid-cols-[repeat(10,minmax(0,2rem))] gap-1.5"
        >
          {Array.from({ length: goal }, (_, index) => {
            const last = index === goal - 1;
            return (
              <span
                key={index}
                className={`grid aspect-square place-items-center rounded-full border text-[11px] tabular-nums ${
                  last
                    ? "border-accent bg-accent text-on-accent"
                    : "border-accent-muted/70 text-muted"
                }`}
              >
                {last ? <GiftIcon /> : index + 1}
              </span>
            );
          })}
        </div>
      ) : null}

      <div className="min-w-0 text-sm">
        {goal > 0 ? (
          <p className="font-semibold [overflow-wrap:anywhere]">
            {goal} {stampsWord(goal)} = {reward}
          </p>
        ) : null}
        {loyaltyRuleLines(settings).map((line) => (
          <p key={line} className="text-muted">
            {line}
          </p>
        ))}
      </div>
      <p className="text-[13px] text-muted">{LOYALTY_PHONE_NOTE}</p>
    </section>
  );
}
