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
import { SalonEventIcon } from "@/components/SalonEventIcon";
import { toDateKey, todayInSalon } from "@/lib/booking";
import { errorText } from "@/lib/error-text";
import {
  type SalonEvent,
  type SalonEventFilter,
  SALON_EVENT_FILTERS,
  eventDayLabel,
  eventTimeLabel,
  groupEventsByDay,
  salonEventDetail,
  salonEventExtra,
  salonEventHref,
  salonEventTitle,
} from "@/lib/salon-events";
import { useNowMs } from "@/lib/use-now-ms";
import { TelegramChoices } from "./telegram-choices";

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
        <SalonEventIcon type={event.type} />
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
