import { SalonEventIcon } from "@/components/SalonEventIcon";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import type { SalonEventType } from "@/lib/salon-events";
import css from "./events.module.css";

const LABEL =
  "Primer: u Obaveštenja jedno za drugim stižu otkazivanje, zahtev za drugi termin i nova ocena, a prekidačem uključite da ocene stižu i na Telegram.";

/** Newest first, as the page lists them. The first three come in one by one. */
const EVENTS: readonly { type: SalonEventType; title: string; detail: string; time: string }[] = [
  { type: "review", title: "Nova ocena: 5/5", detail: "Mila · Ana Petrović", time: "14:20" },
  { type: "client_move_request", title: "Traži drugi termin", detail: "Ivana Ilić · 23. dec", time: "13:45" },
  { type: "client_cancelled", title: "Otkazan termin", detail: "Hana Babić · 24. dec", time: "12:10" },
  { type: "booked", title: "Nova rezervacija", detail: "Milica Vasić · 25. dec", time: "11:32" },
  { type: "confirmed", title: "Termin potvrđen", detail: "Lena Petrović · 23. dec", time: "10:05" },
  { type: "booked", title: "Nova rezervacija", detail: "Lena Petrović · 23. dec", time: "09:48" },
];

/** What happens lands on top of the list, then one kind is sent to Telegram too. */
export function Events() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="rounded-2xl bg-glow/70 p-4">
        <div className="h-[9.25rem] overflow-hidden rounded-xl bg-on-accent">
          <ul className={`site-anim ${css.track}`}>
            {EVENTS.map((event) => (
              <li key={event.time} className="flex h-[3.0833rem] items-center gap-2 px-2.5">
                <SalonEventIcon type={event.type} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold leading-5">{event.title}</span>
                  <span className="block truncate text-xs text-muted">{event.detail}</span>
                </span>
                <span className="shrink-0 self-start pt-2 text-xs max-[350px]:hidden tabular-nums text-muted">{event.time}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-2 flex h-[2.75rem] items-center gap-1.5 rounded-xl bg-on-accent px-2.5">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20.5 3.5 3.75 10.4l5.6 2.25 7.05 7.1L20.5 3.5Z" />
            <path d="M20.5 3.5 9.35 12.65v5.1l2.9-2.2" />
          </svg>
          <span className="min-w-0 flex-1 truncate text-[13px]">Ocene na Telegram</span>
          <span className="relative h-6 w-11 shrink-0 rounded-full border border-accent-muted/60 bg-accent-muted/20">
            <span className={`site-anim absolute -inset-px rounded-full bg-accent ${css.on}`} />
            <span className={`site-anim absolute left-0.5 top-px h-5 w-5 translate-x-5 rounded-full bg-on-accent shadow-sm ${css.knob}`} />
          </span>
        </div>
      </div>
    </MiniPlay>
  );
}
