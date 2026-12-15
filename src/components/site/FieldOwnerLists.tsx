"use client";

import Link from "next/link";
import { useState } from "react";
import type { FieldVisit } from "@/app/teren/actions/visits";
import { FieldMap } from "@/components/site/FieldMap";

const planLabel = (visit: FieldVisit) => {
  if (!visit.purchased) return "Nisu kupili";
  if (visit.plan === "yearly") return "Godišnje";
  if (visit.plan === "monthly") return "Mesečno";
  return "Kupili";
};

const VisitButton = ({
  visit,
  onOpen,
}: {
  visit: FieldVisit;
  onOpen: () => void;
}) => (
  <button
    type="button"
    onClick={onOpen}
    className="w-full rounded-2xl border border-accent-muted/25 bg-surface px-4 py-3 text-left text-background transition hover:border-accent"
  >
    <p className="font-medium">{visit.salonName}</p>
    <p className="mt-1 text-sm text-background/70">{visit.locationLabel}</p>
    <p className="mt-1 text-xs text-background/55">{visit.whenLabel}</p>
  </button>
);

export function FieldOwnerLists({
  purchased,
  cards,
  salonByVisit = {},
}: {
  purchased: FieldVisit[];
  cards: FieldVisit[];
  /** Visit id -> the salon made from it. */
  salonByVisit?: Record<string, string>;
}) {
  const [open, setOpen] = useState<FieldVisit | null>(null);
  const all = [...purchased, ...cards];

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8">
      <h1 className="font-display text-3xl font-bold">Obilasci</h1>
      <p className="mt-2 text-sm text-muted">
        Pinovi na mapi su svi obiđeni saloni. Klik na salon otvara detalj.
      </p>
      <div className="mt-4">
        <FieldMap visits={all} pick={null} />
      </div>
      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="font-display text-xl font-bold">Kupili</h2>
          <div className="mt-3 grid gap-2">
            {purchased.length === 0 ? (
              <p className="text-sm text-muted">Još niko.</p>
            ) : (
              purchased.map((visit) => (
                <VisitButton
                  key={visit.id}
                  visit={visit}
                  onOpen={() => setOpen(visit)}
                />
              ))
            )}
          </div>
        </section>
        <section>
          <h2 className="font-display text-xl font-bold">Samo kartica</h2>
          <div className="mt-3 grid gap-2">
            {cards.length === 0 ? (
              <p className="text-sm text-muted">Još niko.</p>
            ) : (
              cards.map((visit) => (
                <VisitButton
                  key={visit.id}
                  visit={visit}
                  onOpen={() => setOpen(visit)}
                />
              ))
            )}
          </div>
        </section>
      </div>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 md:items-center"
          onClick={() => setOpen(null)}
          role="presentation"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-accent-muted/30 bg-background p-5"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={open.salonName}
          >
            <h3 className="font-display text-2xl font-bold">{open.salonName}</h3>
            <dl className="mt-4 space-y-2 text-sm">
              <div>
                <dt className="text-muted">Lokacija</dt>
                <dd>{open.locationLabel}</dd>
              </div>
              <div>
                <dt className="text-muted">Ocena</dt>
                <dd>{open.rating} / 5</dd>
              </div>
              <div>
                <dt className="text-muted">Status</dt>
                <dd>{planLabel(open)}</dd>
              </div>
              <div>
                <dt className="text-muted">Radnik</dt>
                <dd>{open.workerName}</dd>
              </div>
              <div>
                <dt className="text-muted">Datum</dt>
                <dd>{open.whenLabel}</dd>
              </div>
            </dl>
            <div className="mt-5 flex flex-wrap gap-2">
              {salonByVisit[open.id] ? (
                <Link
                  href={`/teren/saloni/${salonByVisit[open.id]}`}
                  className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover"
                >
                  Otvori salon
                </Link>
              ) : open.purchased ? (
                <Link
                  href={`/teren/saloni/novi?obilazak=${open.id}`}
                  className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover"
                >
                  Napravi salon
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(null)}
                className="rounded-full border border-accent-muted/40 px-4 py-2 text-sm hover:border-accent"
              >
                Zatvori
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
