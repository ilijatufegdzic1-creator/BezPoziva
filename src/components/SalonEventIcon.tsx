import {
  type SalonEventTone,
  type SalonEventType,
  salonEventTone,
} from "@/lib/salon-events";

const ICON_PATHS: Record<SalonEventType, string[]> = {
  booked: [
    "M4.5 7.25A1.75 1.75 0 0 1 6.25 5.5h11.5a1.75 1.75 0 0 1 1.75 1.75v11A1.75 1.75 0 0 1 17.75 20H6.25a1.75 1.75 0 0 1-1.75-1.75v-11Z",
    "M8 3.75v3.5M16 3.75v3.5M4.5 10.25h15M12 12.75v4.5M9.75 15h4.5",
  ],
  booked_confirmed: [
    "M4.5 7.25A1.75 1.75 0 0 1 6.25 5.5h11.5a1.75 1.75 0 0 1 1.75 1.75v11A1.75 1.75 0 0 1 17.75 20H6.25a1.75 1.75 0 0 1-1.75-1.75v-11Z",
    "M8 3.75v3.5M16 3.75v3.5M4.5 10.25h15M9.5 15.25l1.75 1.75 3.25-3.75",
  ],
  confirmed: ["M5 12.5l4.5 4.5L19 7.5"],
  client_cancelled: ["M6.5 6.5l11 11M17.5 6.5l-11 11"],
  salon_cancelled: ["M6.5 6.5l11 11M17.5 6.5l-11 11"],
  expired: ["M12 7.5v5l3 1.75", "M12 3.75a8.25 8.25 0 1 0 0 16.5 8.25 8.25 0 0 0 0-16.5Z"],
  client_move_request: [
    "M4.5 9.5h13.25M14.5 6l3.5 3.5-3.5 3.5",
    "M19.5 15.5H6.25M9.5 12l-3.5 3.5 3.5 3.5",
  ],
  client_moved: [
    "M4.5 9.5h13.25M14.5 6l3.5 3.5-3.5 3.5",
    "M19.5 15.5H6.25M9.5 12l-3.5 3.5 3.5 3.5",
  ],
  change_withdrawn: ["M9 6l-4.5 4.5L9 15", "M4.5 10.5H15a4.5 4.5 0 0 1 0 9h-2.5"],
  change_declined: ["M9 6l-4.5 4.5L9 15", "M4.5 10.5H15a4.5 4.5 0 0 1 0 9h-2.5"],
  change_expired: ["M12 7.5v5l3 1.75", "M12 3.75a8.25 8.25 0 1 0 0 16.5 8.25 8.25 0 0 0 0-16.5Z"],
  salon_moved: [
    "M4.5 9.5h13.25M14.5 6l3.5 3.5-3.5 3.5",
    "M19.5 15.5H6.25M9.5 12l-3.5 3.5 3.5 3.5",
  ],
  salon_added: ["M12 5.5v13M5.5 12h13"],
  no_show: [
    "M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
    "M5 19.5c.8-3.2 3.6-5 7-5 1.1 0 2.1.2 3 .55M16.5 16.5l4 4M20.5 16.5l-4 4",
  ],
  email_failed: [
    "M4.5 7.25A1.75 1.75 0 0 1 6.25 5.5h11.5a1.75 1.75 0 0 1 1.75 1.75v9.5a1.75 1.75 0 0 1-1.75 1.75H6.25a1.75 1.75 0 0 1-1.75-1.75v-9.5Z",
    "M5 7l7 5.5L19 7",
  ],
  review: [
    "M12 4.25l2.3 4.85 5.2.7-3.8 3.7.95 5.25L12 16.2l-4.65 2.55.95-5.25-3.8-3.7 5.2-.7L12 4.25Z",
  ],
  daily_review: ["M4.5 19.5h15M7.5 16v-4.5M12 16V7.5M16.5 16v-3"],
};

const TONE_CLASS: Record<SalonEventTone, string> = {
  good: "bg-success/15 text-success",
  bad: "bg-danger/10 text-danger",
  wait: "bg-warning/15 text-warning",
  plain: "bg-accent-muted/20 text-foreground",
};

/** The round picture before a row in "Obaveštenja". */
export function SalonEventIcon({ type }: { type: SalonEventType }) {
  return (
    <span
      className={`flex size-8 shrink-0 items-center justify-center rounded-full ${TONE_CLASS[salonEventTone(type)]}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-[18px]"
        aria-hidden
      >
        {ICON_PATHS[type].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </span>
  );
}
