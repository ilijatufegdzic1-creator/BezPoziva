"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  loadSalonEvents,
  markSalonEventsSeen,
  type SalonEventsPageData,
} from "@/app/admin/actions/events";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { ButtonSpinner } from "@/components/BusyButton";
import { toDateKey, todayInSalon } from "@/lib/booking";
import { errorText } from "@/lib/error-text";
import {
  type SalonEvent,
  type SalonEventFilter,
  type SalonEventTone,
  type SalonEventType,
  SALON_EVENT_FILTERS,
  eventDayLabel,
  eventTimeLabel,
  groupEventsByDay,
  salonEventDetail,
  salonEventExtra,
  salonEventHref,
  salonEventTitle,
  salonEventTone,
} from "@/lib/salon-events";
import { useNowMs } from "@/lib/use-now-ms";
import { TelegramChoices } from "./telegram-choices";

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

function EventIcon({ type }: { type: SalonEventType }) {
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

const isAfter = (iso: string, than: string | null) =>
  than !== null && new Date(iso).getTime() > new Date(than).getTime();

function EventRow({
  event,
  unseen,
  nowMs,
}: {
  event: SalonEvent;
  unseen: boolean;
  nowMs: number | null;
}) {
  const detail = salonEventDetail(event);
  const extra = salonEventExtra(event);
  return (
    <li>
      <Link
        href={salonEventHref(event)}
        className={`press flex items-start gap-3 rounded-xl px-2.5 py-2.5 text-sm transition hover:bg-accent-muted/15 ${
          unseen ? "bg-accent-tint" : ""
        }`}
      >
        <EventIcon type={event.type} />
        <span className="min-w-0 flex-1">
          <span className={`block ${unseen ? "font-semibold" : "font-medium"}`}>
            {salonEventTitle(event)}
            {unseen ? <span className="sr-only"> (novo)</span> : null}
          </span>
          {detail ? <span className="block text-muted">{detail}</span> : null}
          {extra ? <span className="block text-muted">{extra}</span> : null}
        </span>
        <span className="shrink-0 whitespace-nowrap pt-0.5 text-xs text-muted">
          {/* Minutes ago only once the browser's clock is known. */}
          {eventTimeLabel(event.createdAt, nowMs ?? Number.POSITIVE_INFINITY)}
        </span>
      </Link>
    </li>
  );
}

export function EventsPage({
  initial = null,
  loadError = "",
}: {
  initial?: SalonEventsPageData | null;
  loadError?: string;
}) {
  const [filter, setFilter] = useState<SalonEventFilter>("all");
  const [events, setEvents] = useState<SalonEvent[]>(initial?.events ?? []);
  const [hasMore, setHasMore] = useState(initial?.hasMore ?? false);
  const [busy, setBusy] = useState<"filter" | "more" | null>(null);
  const [message, setMessage] = useState(loadError);
  // What was new when the page opened stays marked while it is open, after
  // the bell in the navigation has gone quiet.
  const [unseenFrom] = useState(initial?.unseenSince ?? null);
  const nowMs = useNowMs();
  const loadSeq = useRef(0);
  const marked = useRef(false);

  useEffect(() => {
    if (marked.current || !initial) return;
    if (!initial.events.some((event) => isAfter(event.createdAt, initial.unseenSince))) {
      return;
    }
    marked.current = true;
    void markSalonEventsSeen().catch(() => {});
  }, [initial]);

  const changeFilter = async (next: SalonEventFilter) => {
    if (next === filter) return;
    const seq = ++loadSeq.current;
    setFilter(next);
    setBusy("filter");
    setMessage("");
    try {
      const page = await loadSalonEvents(next);
      if (seq !== loadSeq.current) return;
      setEvents(page.events);
      setHasMore(page.hasMore);
    } catch (error) {
      if (seq !== loadSeq.current) return;
      setMessage(errorText(error, "Greška pri učitavanju."));
    } finally {
      if (seq === loadSeq.current) setBusy(null);
    }
  };

  const loadMore = async () => {
    const last = events[events.length - 1];
    if (!last || busy) return;
    const seq = ++loadSeq.current;
    setBusy("more");
    setMessage("");
    try {
      const page = await loadSalonEvents(filter, {
        before: last.createdAt,
        // Rows written in the same instant as the last one shown.
        skipIds: events
          .filter((event) => event.createdAt === last.createdAt)
          .map((event) => event.id),
      });
      if (seq !== loadSeq.current) return;
      setEvents((current) => {
        const known = new Set(current.map((event) => event.id));
        return [...current, ...page.events.filter((event) => !known.has(event.id))];
      });
      setHasMore(page.hasMore);
    } catch (error) {
      if (seq !== loadSeq.current) return;
      setMessage(errorText(error, "Greška pri učitavanju."));
    } finally {
      if (seq === loadSeq.current) setBusy(null);
    }
  };

  const today = nowMs === null ? todayInSalon() : toDateKey(new Date(nowMs));
  const groups = groupEventsByDay(events);

  return (
    <AdminPageFrame title="Obaveštenja">
      {initial ? <TelegramChoices initial={initial.telegram} /> : null}

      <div
        className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1"
        role="group"
        aria-label="Koja obaveštenja se prikazuju"
      >
        {SALON_EVENT_FILTERS.map((item) => {
          const active = item.id === filter;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => void changeFilter(item.id)}
              className={`press shrink-0 rounded-full border px-3 py-1 text-sm transition ${
                active
                  ? "border-accent bg-accent text-on-accent"
                  : "border-accent-muted/40 text-muted hover:border-accent hover:text-accent-text"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {message ? (
        <p role="alert" className="mb-3 text-sm text-danger">
          {message}
        </p>
      ) : null}

      <div
        className={busy === "filter" ? "opacity-50 transition-opacity" : "transition-opacity"}
        aria-busy={busy === "filter"}
      >
        {groups.map((group) => (
          <section key={group.dateKey}>
            <h2 className="px-2.5 pb-1 pt-4 text-xs font-medium text-muted">
              {eventDayLabel(group.dateKey, today)}
            </h2>
            <ul className="grid gap-0.5">
              {group.events.map((event) => (
                <EventRow
                  key={event.id}
                  event={event}
                  unseen={isAfter(event.createdAt, unseenFrom)}
                  nowMs={nowMs}
                />
              ))}
            </ul>
          </section>
        ))}

        {events.length === 0 && !message && busy !== "filter" ? (
          <p className="mt-4 rounded-xl border border-accent-muted/20 bg-surface p-4 text-sm text-muted">
            {filter === "all"
              ? "Ovde se redom upisuje sve što se dešava sa terminima: nove rezervacije, potvrde, otkazivanja, pomeranja, ocene i pregled dana."
              : "Nema obaveštenja ove vrste."}
          </p>
        ) : null}
      </div>

      {hasMore ? (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={busy !== null}
            className="press inline-flex min-w-32 items-center justify-center rounded-full border border-accent-muted/40 px-4 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text disabled:opacity-60"
          >
            {busy === "more" ? <ButtonSpinner /> : "Prikaži starija"}
          </button>
        </div>
      ) : null}
    </AdminPageFrame>
  );
}
