import type {
  StatsPreviousPeriod,
  WeekStats,
} from "@/app/admin/actions/stats";
import {
  StatsCard,
  StatsLoadingBlock,
  StatsNote,
} from "@/components/StatsParts";
import {
  type StatsChange,
  barPercent,
  countChange,
  percentChange,
  shortRangeLabel,
  terminWord,
} from "@/lib/stats-insights";

type Metric = {
  id: string;
  label: string;
  current: number;
  previous: number;
  currentLabel: string;
  previousLabel: string;
  change: StatsChange;
  /** Whether a rise is the good direction; for no-shows it is not. */
  moreIsBetter: boolean;
};

const formatMoney = (value: number, currency: "RSD" | "EUR") =>
  `${new Intl.NumberFormat("sr-RS", { maximumFractionDigits: 0 }).format(value)} ${currency}`;

const withTermini = (label: string, value: number) =>
  `${label} ${terminWord(Math.round(value * 10) / 10)}`;

const buildMetrics = (
  stats: WeekStats,
  previous: StatsPreviousPeriod,
): Metric[] => {
  const hasRsd = stats.totalRsd > 0 || previous.rsd > 0;
  const hasEur = stats.totalEur > 0 || previous.eur > 0;
  // Two currencies cannot share a bar, so each gets its own row.
  const earnings: Metric[] =
    hasRsd && hasEur
      ? (["RSD", "EUR"] as const).map((currency) => {
          const current = currency === "RSD" ? stats.totalRsd : stats.totalEur;
          const before = currency === "RSD" ? previous.rsd : previous.eur;
          return {
            id: `earnings-${currency}`,
            label: `Zarada · ${currency}`,
            current,
            previous: before,
            currentLabel: formatMoney(current, currency),
            previousLabel: formatMoney(before, currency),
            change: percentChange(current, before),
            moreIsBetter: true,
          };
        })
      : [
          {
            id: "earnings",
            label: "Zarada",
            current: hasEur ? stats.totalEur : stats.totalRsd,
            previous: hasEur ? previous.eur : previous.rsd,
            currentLabel: stats.totalEarningsLabel,
            previousLabel: previous.earningsLabel,
            change: percentChange(
              hasEur ? stats.totalEur : stats.totalRsd,
              hasEur ? previous.eur : previous.rsd,
            ),
            moreIsBetter: true,
          },
        ];
  const average = stats.totalReservations / Math.max(1, stats.workingDays);
  return [
    ...earnings,
    {
      id: "reservations",
      label: "Rezervacije",
      current: stats.totalReservations,
      previous: previous.reservations,
      currentLabel: String(stats.totalReservations),
      previousLabel: String(previous.reservations),
      change: percentChange(stats.totalReservations, previous.reservations),
      moreIsBetter: true,
    },
    {
      id: "average",
      label: "Prosek radnog dana",
      current: average,
      previous: previous.avgReservations,
      currentLabel: withTermini(stats.avgReservationsLabel, average),
      previousLabel: withTermini(
        previous.avgReservationsLabel,
        previous.avgReservations,
      ),
      change: percentChange(average, previous.avgReservations),
      moreIsBetter: true,
    },
    {
      id: "no-show",
      label: "Nisu se pojavili",
      current: stats.noShow,
      previous: previous.noShow,
      currentLabel: String(stats.noShow),
      previousLabel: String(previous.noShow),
      change: countChange(stats.noShow, previous.noShow),
      moreIsBetter: false,
    },
  ];
};

// The arrow and the words say which way it went; the colour only repeats it.
const changeTone = (metric: Metric) => {
  if (metric.change.direction === "same") return "text-muted";
  const good = (metric.change.direction === "up") === metric.moreIsBetter;
  return good ? "text-success" : "text-danger";
};

const spokenChange = (change: StatsChange) => {
  if (change.direction === "same") return change.label;
  const words = change.label.replace(/^[▲▼]\s*/, "");
  return `${change.direction === "up" ? "porast" : "pad"}: ${words}`;
};

const Swatch = ({ className }: { className: string }) => (
  <span
    aria-hidden
    className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-sm ${className}`}
  />
);

const BarRow = ({
  percent,
  label,
  barClass,
  muted = false,
  name,
}: {
  percent: number;
  label: string;
  barClass: string;
  muted?: boolean;
  /** Which period the row is, for screen readers. */
  name: string;
}) => (
  <div
    className={`grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-2.5 text-[13px] ${
      muted ? "text-muted" : ""
    }`}
  >
    <div aria-hidden className="flex">
      <div
        className={`h-2.5 rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${barClass}`}
        style={{ width: `${percent}%` }}
      />
    </div>
    <span className="text-right tabular-nums">
      <span className="sr-only">{name}: </span>
      {label}
    </span>
  </div>
);

/**
 * This period against the one of the same length right before it. Per number:
 * its name, the change, and the two periods as bars one under the other.
 */
export function StatsComparisonCard({
  stats,
  previous,
  error,
  onRetry,
}: {
  stats: WeekStats;
  /** Null while loading. */
  previous: StatsPreviousPeriod | null;
  error?: string;
  onRetry?: () => void;
}) {
  if (!previous) {
    return (
      <StatsCard>
        {error ? (
          <p className="text-[13px] text-danger">
            {error}{" "}
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="underline underline-offset-4"
              >
                Pokušaj ponovo
              </button>
            ) : null}
          </p>
        ) : (
          <StatsLoadingBlock className="h-40" />
        )}
      </StatsCard>
    );
  }
  const currentRange = shortRangeLabel(stats.from, stats.to);
  const metrics = buildMetrics(stats, previous);
  return (
    <StatsCard className="gap-3.5">
      <p className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted">
        <span>
          <Swatch className="bg-accent" />
          <span className="sr-only">Ovaj period: </span>
          {currentRange}
        </span>
        <span>
          <Swatch className="bg-foreground/30" />
          <span className="sr-only">Prethodni period: </span>
          {previous.rangeLabel}
        </span>
      </p>
      {previous.reservations === 0 ? (
        <StatsNote>
          U prethodnom periodu nema rezervacija, pa nema sa čim da se uporedi.
        </StatsNote>
      ) : (
        <div className="grid gap-x-8 sm:grid-cols-2">
          {metrics.map((metric) => {
            const max = Math.max(metric.current, metric.previous);
            return (
              <div
                key={metric.id}
                className="flex flex-col gap-1.5 border-t border-accent-muted/15 py-3 last:pb-0"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-sm font-semibold">{metric.label}</h3>
                  <span className={`text-[13px] ${changeTone(metric)}`}>
                    <span aria-hidden>{metric.change.label}</span>
                    <span className="sr-only">
                      {spokenChange(metric.change)}
                    </span>
                  </span>
                </div>
                <BarRow
                  name="Ovaj period"
                  percent={barPercent(metric.current, max)}
                  label={metric.currentLabel}
                  barClass="bg-accent"
                />
                <BarRow
                  name="Prethodni period"
                  percent={barPercent(metric.previous, max)}
                  label={metric.previousLabel}
                  barClass="bg-foreground/30"
                  muted
                />
              </div>
            );
          })}
        </div>
      )}
    </StatsCard>
  );
}
