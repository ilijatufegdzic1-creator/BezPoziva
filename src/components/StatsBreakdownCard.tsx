"use client";

import { useState } from "react";
import type { WeekStatBreakdown } from "@/app/admin/actions/stats";
import { StatsCard, StatsNote } from "@/components/StatsParts";
import { barPercent, terminWord } from "@/lib/stats-insights";

const Chevron = ({ open }: { open: boolean }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden
    className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
  >
    <path
      d="M5 7.5 10 12.5 15 7.5"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const earningsOf = (item: WeekStatBreakdown) => item.rsd || item.eur;

/**
 * One row per employee or service: name and count on the left, earnings on
 * the right, and a bar that fills against the largest row. Tapping a row
 * opens its totals, average and attendance in place.
 */
export function StatsBreakdownCard({
  title,
  items,
  mixedCurrencies,
  limit,
  showAllLabel = "Prikaži sve",
}: {
  title: string;
  items: WeekStatBreakdown[];
  /** RSD and EUR in the same period cannot share a scale: size by count. */
  mixedCurrencies: boolean;
  /** Rows shown before "show all"; everything when left out. */
  limit?: number;
  showAllLabel?: string;
}) {
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const [showAll, setShowAll] = useState(false);
  const toggle = (id: string) =>
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Bars follow earnings, unless the currencies are mixed or nothing has
  // been earned yet; then they follow the number of reservations.
  const byCount =
    mixedCurrencies || items.every((item) => earningsOf(item) === 0);
  const measure = (item: WeekStatBreakdown) =>
    byCount ? item.totalReservations : earningsOf(item);
  const sorted = [...items].sort(
    (left, right) =>
      measure(right) - measure(left) ||
      right.totalReservations - left.totalReservations ||
      left.name.localeCompare(right.name, "sr"),
  );
  const max = Math.max(0, ...sorted.map(measure));
  const hasData = items.some((item) => item.totalReservations > 0);
  const collapsible = limit !== undefined && sorted.length > limit;
  const visible = collapsible && !showAll ? sorted.slice(0, limit) : sorted;

  return (
    <StatsCard>
      <h2 className="text-base font-semibold">{title}</h2>
      {!hasData ? (
        <StatsNote>U ovom periodu nema rezervacija.</StatsNote>
      ) : (
        <>
          <ul className="grid gap-1">
            {visible.map((item) => {
              const open = openIds.has(item.id);
              return (
                <li key={item.id} className="min-w-0">
                  <button
                    type="button"
                    aria-expanded={open}
                    data-press="soft"
                    onClick={() => toggle(item.id)}
                    className="block w-full py-1 text-left"
                  >
                    <span className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
                      <span className="flex min-w-0">
                        <span className="truncate">{item.name}</span>
                        <span className="shrink-0 whitespace-pre">
                          {" · "}
                          {item.totalReservations}{" "}
                          {terminWord(item.totalReservations)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        {item.totalEarningsLabel}
                        <Chevron open={open} />
                      </span>
                    </span>
                    <span className="block h-2 rounded bg-foreground/10">
                      <span
                        className="block h-full rounded bg-accent transition-[width] duration-500 ease-out motion-reduce:transition-none"
                        style={{ width: `${barPercent(measure(item), max)}%` }}
                      />
                    </span>
                  </button>
                  {open ? (
                    <dl className="settle-in mt-2 grid gap-2 rounded-xl bg-foreground/5 px-3 py-2.5 text-[13px] sm:grid-cols-3">
                      <div>
                        <dt className="text-xs text-muted">Ukupno</dt>
                        <dd className="mt-0.5 font-medium">
                          {item.totalReservations} rezervacija ·{" "}
                          {item.totalEarningsLabel}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Prosek radnog dana</dt>
                        <dd className="mt-0.5 font-medium">
                          {item.avgReservationsLabel} rezervacija ·{" "}
                          {item.avgEarningsLabel}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">
                          Pojavili se / nisu se pojavili
                        </dt>
                        <dd className="mt-0.5 font-medium">
                          {item.showedUp} se pojavilo · {item.noShow} nije
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {collapsible ? (
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((current) => !current)}
              className="self-start py-1 text-[13px] text-accent-text underline-offset-4 hover:underline"
            >
              {showAll ? "Prikaži manje" : `${showAllLabel} (${sorted.length})`}
            </button>
          ) : null}
        </>
      )}
    </StatsCard>
  );
}
