"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import {
  setTelegramNotify,
  type SalonEventsPageData,
} from "@/app/admin/actions/events";
import { AccentSwitch } from "@/components/AccentSwitch";
import { TELEGRAM_KIND_INFO, type TelegramKind } from "@/lib/telegram-notify";

const SAVE_ERROR = "Izbor nije sačuvan. Pokušajte ponovo.";

function PlaneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5 shrink-0"
      aria-hidden
    >
      <path d="M20.5 3.5 3.75 10.4l5.6 2.25 7.05 7.1L20.5 3.5Z" />
      <path d="M20.5 3.5 9.35 12.65v5.1l2.9-2.2" />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
      aria-hidden
    >
      <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      className="size-[18px]"
      aria-hidden
    >
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 11v5.25M12 7.75v.01" />
    </svg>
  );
}

/**
 * The row on top of "Obaveštenja": which notifications also arrive as
 * Telegram messages. Closed it is one line with how many are on; open, a
 * switch for each kind, saved as it is flipped, and an (i) that says when
 * that message comes.
 */
export function TelegramChoices({
  initial,
}: {
  initial: SalonEventsPageData["telegram"];
}) {
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState(initial.choices);
  const [explained, setExplained] = useState<TelegramKind | null>(null);
  const [error, setError] = useState("");
  const panelId = useId();
  // Saves go one after another: each reads the stored choice before writing,
  // so two at once could undo each other.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const frame =
    "mb-3 rounded-xl border border-accent-muted/25 bg-surface text-sm";

  if (!initial.connected) {
    return (
      <Link
        href="/admin/podesavanja/pristup"
        className={`${frame} press flex items-center gap-2.5 px-3.5 py-3 transition hover:border-accent`}
      >
        <PlaneIcon />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">Telegram poruke</span>
          <span className="block text-muted">
            Telegram nije povezan. Povežite ga da Vam obaveštenja stižu i kao
            poruke.
          </span>
        </span>
        <span className="shrink-0 text-accent-text">Poveži</span>
      </Link>
    );
  }

  const toggle = (kind: TelegramKind, on: boolean) => {
    setError("");
    setChoices((current) => ({ ...current, [kind]: on }));
    const undo = () => {
      setChoices((current) => ({ ...current, [kind]: !on }));
      setError(SAVE_ERROR);
    };
    queue.current = queue.current.then(async () => {
      try {
        const result = await setTelegramNotify(kind, on);
        if (!result.ok) undo();
      } catch {
        undo();
      }
    });
  };

  const onCount = initial.kinds.filter((kind) => choices[kind]).length;

  return (
    <section className={frame}>
      <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="press flex w-full items-center gap-2.5 rounded-xl px-3.5 py-3 text-left"
        >
          <PlaneIcon />
          <span className="min-w-0 flex-1 font-medium">Telegram poruke</span>
          <span className="shrink-0 text-muted">
            {onCount} od {initial.kinds.length}
          </span>
          <Chevron open={open} />
      </button>

      {open ? (
        <div id={panelId} className="border-t border-accent-muted/20 px-3.5 pb-2 pt-3">
          <p className="text-muted">
            Izaberite šta Vam stiže i kao poruka na Telegram. Na ovoj stranici
            se i dalje vidi sve.
          </p>
          {error ? (
            <p role="alert" className="mt-2 text-danger">
              {error}
            </p>
          ) : null}
          <ul className="mt-1 divide-y divide-accent-muted/15">
            {initial.kinds.map((kind) => {
              const { label, info } = TELEGRAM_KIND_INFO[kind];
              const infoId = `${panelId}-${kind}`;
              const shown = explained === kind;
              return (
                <li key={kind} className="py-1.5">
                  <div className="flex items-center gap-1">
                    <span className="min-w-0">{label}</span>
                    <button
                      type="button"
                      aria-label={`Objašnjenje: ${label}`}
                      aria-expanded={shown}
                      aria-controls={infoId}
                      onClick={() => setExplained(shown ? null : kind)}
                      className={`grid size-8 shrink-0 place-items-center rounded-full transition hover:text-accent-text ${
                        shown ? "text-accent-text" : "text-muted"
                      }`}
                    >
                      <InfoIcon />
                    </button>
                    <span className="ml-auto flex">
                      <AccentSwitch
                        checked={choices[kind]}
                        onChange={(on) => toggle(kind, on)}
                        label={`${label} na Telegram`}
                      />
                    </span>
                  </div>
                  {shown ? (
                    <p id={infoId} className="pb-1.5 pr-12 text-muted">
                      {info}
                    </p>
                  ) : null}
                  {kind === "bookings" && !choices.bookings && initial.bookingsWait ? (
                    <p className="pb-1.5 pr-12 text-warning">
                      Rezervacije čekaju Vašu potvrdu. Bez poruke ih potvrđujete
                      samo na stranici Čekaju.
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
