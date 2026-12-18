"use client";

import { useState } from "react";
import type { WeekStatDay } from "@/app/admin/actions/stats";
import { StatsCard, StatsNote, statsChipClass } from "@/components/StatsParts";
import { formatDayLabel } from "@/lib/booking";
import { terminWord } from "@/lib/stats-insights";

type Metric = "earnings" | "reservations";

const METRICS: { id: Metric; label: string }[] = [
  { id: "earnings", label: "Zarada" },
  { id: "reservations", label: "Rezervacije" },
];

/** The bars of the chart start rising within this long, however many there are. */
const RISE_SPREAD_MS = 240;
/** Up to this many bars each get their value above and their day below. */
const LABELED_BARS = 7;

const shortDate = (dateKey: string) => {
  const label = formatDayLabel(dateKey);
  return `${label.day}. ${label.month}`;
};

const barName = (day: WeekStatDay, weekly: boolean) => {
  if (weekly) return `nedelja od ${shortDate(day.dateKey)}`;
  return `${formatDayLabel(day.dateKey).short} ${shortDate(day.dateKey)}`;
};

const valueLabel = (day: WeekStatDay, metric: Metric) =>
  metric === "earnings"
    ? day.earningsLabel
    : `${day.reservations} ${terminWord(day.reservations)}`;

const caption = (day: WeekStatDay, metric: Metric) => {
  if (metric === "reservations") return String(day.reservations);
  return day.earnings === 0 ? "0" : day.earningsLabel.replace(/ RSD| EUR/g, "");
};

export function StatsTrendCard({
  days,
  weekly,
  rangeLabel,
  totalEarningsLabel,
  totalReservations,
  animateKey,
}: {
  days: WeekStatDay[];
  /** One bar is a week, not a day. */
  weekly: boolean;
  rangeLabel: string;
  totalEarningsLabel: string;
  totalReservations: number;
  /** Names the data shown; when it changes the bars rise again. */
  animateKey: string;
}) {
  const [metric, setMetric] = useState<Metric>("earnings");
  const [picked, setPicked] = useState<{ key: string; index: number } | null>(
    null,
  );
  const dataKey = `${animateKey}:${metric}`;
  // A bar picked in another period or metric no longer points at anything.
  const pickedIndex = picked?.key === dataKey ? picked.index : null;

  const values = days.map((day) =>
    metric === "earnings" ? day.earnings : day.reservations,
  );
  const max = Math.max(0, ...values);
  const peakIndex = max > 0 ? values.indexOf(max) : -1;
  const labeled = days.length <= LABELED_BARS;
  const metricLabel = METRICS.find((item) => item.id === metric)?.label ?? "";
  const totalLabel =
    metric === "earnings"
      ? totalEarningsLabel
      : `${totalReservations} ${terminWord(totalReservations)}`;

  const shownIndex = pickedIndex ?? peakIndex;
  const shownDay = shownIndex >= 0 ? days[shownIndex] : undefined;
  const readout = shownDay
    ? `${pickedIndex === null ? "Najviše: " : ""}${barName(shownDay, weekly)} · ${valueLabel(shownDay, metric)}`
    : "";
  const summary =
    peakIndex >= 0
      ? `${metricLabel} po ${weekly ? "nedeljama" : "danima"}, ${rangeLabel}. Ukupno ${totalLabel}. Najviše ${barName(days[peakIndex], weekly)}: ${valueLabel(days[peakIndex], metric)}.`
      : `${metricLabel} po ${weekly ? "nedeljama" : "danima"}, ${rangeLabel}. Nema podataka.`;

  const last = days[days.length - 1];
  const middle = days[Math.floor((days.length - 1) / 2)];
  const lastLabel = last
    ? last.coversToday
      ? weekly
        ? "ove nedelje"
        : "danas"
      : shortDate(last.dateKey)
    : "";

  return (
    <StatsCard>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Trend</h2>
        <div
          role="group"
          aria-label="Šta trend prikazuje"
          className="flex gap-1 text-xs"
        >
          {METRICS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={metric === item.id}
              onClick={() => setMetric(item.id)}
              className={`px-2.5 py-1.5 ${statsChipClass(metric === item.id)}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {peakIndex < 0 ? (
        <StatsNote>
          {metric === "earnings" && totalReservations > 0
            ? "U ovom periodu još nema zarade."
            : "U ovom periodu nema rezervacija."}
        </StatsNote>
      ) : (
        <>
          <p className="text-xs text-muted" aria-hidden>
            {readout}
          </p>
          <div
            key={dataKey}
            role="img"
            aria-label={summary}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") setPicked(null);
            }}
            className={`flex h-[110px] items-stretch sm:h-44 ${
              labeled ? "gap-1.5 pt-5 sm:gap-3" : days.length > 45 ? "gap-px" : "gap-[3px]"
            }`}
          >
            {days.map((day, index) => {
              const value = values[index];
              const percent = (value / max) * 100;
              const active = pickedIndex === index;
              const delay = Math.round((index / days.length) * RISE_SPREAD_MS);
              return (
                <div
                  key={day.dateKey}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") {
                      setPicked({ key: dataKey, index });
                    }
                  }}
                  onClick={() => setPicked({ key: dataKey, index })}
                  className="relative min-w-0 flex-1"
                >
                  {labeled ? (
                    <span
                      className={`chart-fade pointer-events-none absolute inset-x-0 whitespace-nowrap text-center text-[11px] font-semibold tabular-nums ${
                        day.coversToday ? "text-foreground" : "text-muted"
                      }`}
                      style={{
                        bottom: `calc(${percent}% + 3px)`,
                        animationDelay: `${delay + 200}ms`,
                      }}
                    >
                      {caption(day, metric)}
                    </span>
                  ) : null}
                  <span
                    className={`chart-bar absolute inset-x-0 bottom-0 rounded-t-[3px] ${
                      value > 0
                        ? day.coversToday || active
                          ? "bg-accent"
                          : "bg-accent/50"
                        : "bg-accent/20"
                    } ${active ? "outline outline-1 outline-offset-1 outline-foreground/70" : ""}`}
                    style={{
                      height: value > 0 ? `max(${percent}%, 3px)` : "2px",
                      animationDelay: `${delay}ms`,
                    }}
                  />
                </div>
              );
            })}
          </div>
          {labeled ? (
            <div
              aria-hidden
              className="flex gap-1.5 text-center text-[11px] text-muted sm:gap-3"
            >
              {days.map((day) => (
                <span
                  key={day.dateKey}
                  className={`min-w-0 flex-1 ${
                    day.coversToday ? "font-semibold text-foreground" : ""
                  }`}
                >
                  {weekly ? shortDate(day.dateKey) : formatDayLabel(day.dateKey).short}
                </span>
              ))}
            </div>
          ) : (
            <div
              aria-hidden
              className="flex justify-between text-[11px] text-muted"
            >
              <span>{shortDate(days[0].dateKey)}</span>
              <span>{middle ? shortDate(middle.dateKey) : ""}</span>
              <span
                className={last?.coversToday ? "font-semibold text-foreground" : ""}
              >
                {lastLabel}
              </span>
            </div>
          )}
        </>
      )}
    </StatsCard>
  );
}
