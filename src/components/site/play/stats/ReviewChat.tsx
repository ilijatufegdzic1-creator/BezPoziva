import { SCREEN } from "@/components/site/flow";
import { MARKETING_FLOW } from "@/lib/marketing";
import css from "./stats.module.css";

type Review = {
  day: string;
  date: string;
  counts: readonly (readonly [string, string])[];
  earnings: string;
  staff: string;
  tomorrow: string;
};

const TITLE = "📝 Pregled dana — Studio LUNA";
/** Ten minutes after the salon closes (lib/review-timing.ts), at the next quarter of an hour. */
const SENT_AT = "18:15";

/** Worded as in formatTelegramDailyReview, with the figures of the screenshots. */
const YESTERDAY: Review = {
  day: "Juče",
  date: "ponedeljak, 21. decembar",
  counts: [
    ["Završeno", "27"],
    ["Nisu došli", "0"],
    ["Čeka potvrdu", "0"],
  ],
  earnings: "69.700 RSD",
  staff: "Sara 21.600 · Nina 19.200 · Ivana 15.900 · Mila 13.000",
  tomorrow: "Sutra: 20 potvrđenih, prvi u 09:00",
};
const TODAY: Review = {
  day: "Danas",
  date: "utorak, 22. decembar",
  counts: [
    ["Završeno", "19"],
    ["Nisu došli", "1"],
    ["Čeka potvrdu", "0"],
  ],
  earnings: "60.300 RSD",
  staff: "Sara 23.100 · Nina 15.200 · Ivana 11.400 · Mila 10.600",
  tomorrow: "Sutra: 26 potvrđenih, prvi u 09:00",
};

function Message({ review, fresh = false }: { review: Review; fresh?: boolean }) {
  return (
    <>
      <p className="mb-[0.5em] text-center">
        <span className="rounded-full bg-foreground/15 px-[0.9em] py-[0.25em] text-[0.7em] font-semibold">
          {review.day}
        </span>
      </p>
      <div className="mr-[0.6em] rounded-[1em] rounded-bl-[0.3em] bg-on-accent px-[0.85em] py-[0.7em] text-[0.92em] leading-snug shadow-[0_1px_2px_rgba(85,38,61,0.16)]">
        <p className="font-bold">{TITLE}</p>
        <p>{review.date}</p>
        <dl className="mt-[0.7em]">
          {review.counts.map(([label, value]) => (
            <div key={label}>
              <dt className="inline font-bold">{label}</dt>
              <dd className="inline">: {value}</dd>
            </div>
          ))}
        </dl>
        <p className="relative mt-[0.7em]">
          {fresh ? (
            <span
              className={`site-anim site-flow-late absolute -inset-x-[0.35em] -inset-y-[0.12em] rounded-[0.4em] bg-accent/25 ${css.sum}`}
            />
          ) : null}
          <span className="relative">
            <b>Zarada</b>: {review.earnings}
          </span>
        </p>
        <p>Po zaposlenom: {review.staff}</p>
        <p className="mt-[0.7em]">{review.tomorrow}</p>
        <p className="text-right text-[0.8em] leading-none text-muted">{SENT_AT}</p>
      </div>
    </>
  );
}

/** Scene 3: the day's review arrives in the owner's Telegram. */
export function ReviewChat() {
  const { chat } = MARKETING_FLOW;
  return (
    <div className={`site-anim site-flow-chatbg ${SCREEN} ${css.chat}`}>
      <div className="relative z-10 flex items-center gap-[0.6em] border-b border-accent-muted/25 bg-on-accent px-[0.9em] pb-[0.7em] pt-[1.5em]">
        <svg viewBox="0 0 20 20" className="h-[1.1em] w-[1.1em] text-muted" fill="none">
          <path d="M12.5 4.5 7 10l5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="flex h-[2.1em] w-[2.1em] items-center justify-center rounded-full bg-foreground text-background">
          <svg viewBox="0 0 24 24" className="h-[1.1em] w-[1.1em]" fill="none">
            <path
              d="M20.5 4.5 3.8 11.2c-.7.3-.7 1.2 0 1.5l4.2 1.5 1.6 4.6c.2.7 1.1.8 1.5.2l2.2-2.9 4 3c.6.4 1.4.1 1.5-.6L21.6 5.5c.1-.8-.5-1.3-1.1-1Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="m8 14.2 9-6.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </span>
        <span>
          <span className="block text-[0.9em] font-semibold leading-tight">{chat.name}</span>
          <span className="block text-[0.7em] leading-tight text-muted">{chat.status}</span>
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-end overflow-hidden px-[0.7em]">
        {/* The older review moves up when the new one comes in under it. */}
        <div className={`site-anim ${css.older}`}>
          <Message review={YESTERDAY} />
        </div>
        <div className={`site-anim mt-[0.7em] pb-[0.1em] ${css.arrive}`}>
          <Message review={TODAY} fresh />
        </div>
      </div>
      <p className="mx-[0.9em] mb-[1em] mt-[0.8em] rounded-full bg-on-accent px-[1.1em] py-[0.6em] text-[0.78em] text-muted">
        {chat.input}
      </p>
    </div>
  );
}
