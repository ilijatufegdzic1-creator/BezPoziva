import { MiniPlay } from "@/components/site/play/MiniPlay";
import css from "./reminder-review.module.css";

const LABEL =
  "Primer: klijentu stiže email sa podsetnikom za termin, a posle termina ocenjuje uslugu sa pet zvezdica.";

const STARS = [0, 1, 2, 3, 4];
/** Between one star and the next, in seconds. */
const STAR_STEP = 0.16;

/** The star of the rating page (components/RatingStars). */
const Star = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" className={`h-9 w-9 ${className}`} fill="currentColor">
    <path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9L12 2.5z" />
  </svg>
);

/** The reminder drops in; after the visit the stars fill one by one. */
export function ReminderReview() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="rounded-2xl bg-glow/70 p-4">
        {/* An empty place until the email lands on it. */}
        <div className="rounded-xl bg-on-accent/40">
          <div className={`site-anim rounded-xl bg-on-accent p-3 ${css.email}`}>
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface text-background">
                <svg viewBox="0 0 20 20" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                  <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
                  <path d="m3 6 7 5 7-5" strokeLinecap="round" />
                </svg>
              </span>
              <span className="font-semibold text-foreground">Studio LUNA</span>
              <span className="ml-auto">sada</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold">Podsetnik za tvoj termin</p>
            <p className="text-xs text-muted">utorak, 22. decembar 11:30</p>
          </div>
        </div>

        <div className="mt-4 flex items-baseline justify-between gap-2">
          <span className="text-base font-semibold">Kako je bilo?</span>
          <span className={`site-anim text-sm text-muted ${css.word}`}>Odlično</span>
        </div>
        <div className="mt-1.5 flex justify-between">
          {STARS.map((star) => (
            <span key={star} className="relative">
              <Star className="text-accent-muted/50" />
              <span
                style={{ animationDelay: `${star * STAR_STEP}s` }}
                className={`site-anim absolute inset-0 text-accent ${css.star}`}
              >
                <Star className="" />
              </span>
            </span>
          ))}
        </div>
      </div>
    </MiniPlay>
  );
}
