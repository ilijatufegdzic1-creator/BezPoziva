import type { ReactNode } from "react";
import type { StatsInsights, WeekStats } from "@/app/admin/actions/stats";
import {
  StatsCard,
  StatsLoadingBlock,
  StatsNote,
} from "@/components/StatsParts";
import {
  type StatsWeekday,
  hourShade,
  strongestWeekday,
  terminWord,
} from "@/lib/stats-insights";

const Question = ({ children }: { children: string }) => (
  <h3 className="text-[13px] font-normal text-muted">{children}</h3>
);

const Answer = ({ children }: { children: ReactNode }) => (
  <p className="text-base font-semibold leading-snug">{children}</p>
);

const capitalize = (value: string) =>
  value.charAt(0).toLocaleUpperCase("sr-Latn") + value.slice(1);

/** Shown in place of a card's numbers that could not be loaded. */
const LoadError = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) => (
  <p className="text-[13px] text-danger">
    {message}{" "}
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
);

export function StatsWeekdayCard({
  weekdays,
  error,
  onRetry,
}: {
  /** Null while the weekdays of a long period are still loading. */
  weekdays: StatsWeekday[] | null;
  error?: string;
  onRetry?: () => void;
}) {
  const strongest = weekdays ? strongestWeekday(weekdays) : null;
  const max = strongest?.average ?? 0;
  return (
    <StatsCard className="gap-2">
      <Question>Koji dan je najjači?</Question>
      {!weekdays ? (
        error ? (
          <LoadError message={error} onRetry={onRetry} />
        ) : (
          <StatsLoadingBlock className="h-[124px]" />
        )
      ) : !strongest ? (
        <StatsNote>Još nema rezervacija da se dani uporede.</StatsNote>
      ) : (
        <>
          <Answer>
            {capitalize(strongest.name)} · u proseku {strongest.averageLabel}{" "}
            {terminWord(strongest.average)}
          </Answer>
          <div
            role="img"
            aria-label={`Prosečan broj termina po danu u nedelji: ${weekdays
              .map((item) => `${item.name} ${item.averageLabel}`)
              .join(", ")}.`}
            className="grid h-[70px] grid-cols-7 items-end gap-2"
          >
            {weekdays.map((item) => (
              <div
                key={item.day}
                title={`${capitalize(item.name)}: ${item.averageLabel}`}
                className={`rounded-t-[3px] transition-[height] duration-500 ease-out motion-reduce:transition-none ${
                  item.day === strongest.day
                    ? "bg-accent"
                    : item.average > 0
                      ? "bg-accent/50"
                      : "bg-accent/20"
                }`}
                style={{
                  height:
                    item.average > 0
                      ? `max(${(item.average / max) * 100}%, 3px)`
                      : "2px",
                }}
              />
            ))}
          </div>
          <div
            aria-hidden
            className="grid grid-cols-7 gap-2 text-center text-[11px] text-muted"
          >
            {weekdays.map((item) => (
              <span
                key={item.day}
                className={
                  item.day === strongest.day ? "font-semibold text-foreground" : ""
                }
              >
                {item.short}
              </span>
            ))}
          </div>
        </>
      )}
    </StatsCard>
  );
}

/** Empty … busiest. The accent is laid over the card, so it reads in any theme. */
const SHADES = [
  "bg-accent/15",
  "bg-accent/30",
  "bg-accent/50",
  "bg-accent/75",
  "bg-accent",
];

const hoursAnswer = (insights: StatsInsights) => {
  const { busiestHours: busiest, quietestHours: quietest } = insights;
  if (!busiest) return "";
  const most = `Najviše od ${busiest.from} do ${busiest.to} h`;
  return quietest
    ? `${most}, najmanje od ${quietest.from} do ${quietest.to} h`
    : most;
};

export function StatsHoursCard({
  insights,
  error,
  onRetry,
}: {
  /** Null while loading. */
  insights: StatsInsights | null;
  error?: string;
  onRetry?: () => void;
}) {
  const hours = insights?.hours ?? [];
  const max = Math.max(0, ...hours.map((item) => item.count));
  const columns = { gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` };
  return (
    <StatsCard className="gap-2">
      <Question>Kada je gužva, a kada prazno?</Question>
      {!insights ? (
        error ? (
          <LoadError message={error} onRetry={onRetry} />
        ) : (
          <StatsLoadingBlock className="h-[92px]" />
        )
      ) : max === 0 ? (
        <StatsNote>Još nema rezervacija da se sati uporede.</StatsNote>
      ) : (
        <>
          <Answer>{hoursAnswer(insights)}</Answer>
          <div
            role="img"
            aria-label={`Broj termina po satu početka: ${hours
              .map((item) => `${item.hour} h ${item.count}`)
              .join(", ")}.`}
            className="grid gap-1"
            style={columns}
          >
            {hours.map((item) => (
              <div
                key={item.hour}
                title={`${item.hour}–${item.hour + 1} h: ${item.count} ${terminWord(item.count)}`}
                className={`h-6 rounded ${SHADES[hourShade(item.count, max)]}`}
              />
            ))}
          </div>
          <div
            aria-hidden
            className="grid gap-1 text-center text-[11px] tabular-nums text-muted"
            style={columns}
          >
            {hours.map((item) => (
              <span key={item.hour}>{item.hour}</span>
            ))}
          </div>
          <div
            aria-hidden
            className="flex items-center gap-1.5 text-[11px] text-muted"
          >
            <span>prazno</span>
            {SHADES.map((shade) => (
              <span key={shade} className={`h-2 w-3.5 rounded-sm ${shade}`} />
            ))}
            <span>gužva</span>
          </div>
        </>
      )}
    </StatsCard>
  );
}

export function StatsNoShowCard({ stats }: { stats: WeekStats }) {
  const total = stats.totalReservations;
  const { showedUp, noShow } = stats;
  // Not yet due, or never confirmed: neither came nor missed.
  const waiting = Math.max(0, total - showedUp - noShow);
  const percent = total > 0 ? (noShow / total) * 100 : 0;
  const percentLabel =
    noShow > 0 && percent < 1 ? "manje od 1%" : `${Math.round(percent)}%`;
  const share = (count: number) => (total > 0 ? (count / total) * 100 : 0);
  return (
    <StatsCard className="gap-2">
      <Question>Koliko njih ne dođe?</Question>
      {total === 0 ? (
        <StatsNote>U ovom periodu nema rezervacija.</StatsNote>
      ) : (
        <>
          <Answer>
            {noShow} od {total} · {percentLabel}
          </Answer>
          <div
            role="img"
            aria-label={`Od ${total} rezervacija pojavilo se ${showedUp}, nije došlo ${noShow}${
              waiting > 0 ? `, još čeka ${waiting}` : ""
            }.`}
            className="flex h-2 gap-px overflow-hidden rounded bg-foreground/10"
          >
            <span
              className="bg-accent transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{ width: `${share(showedUp)}%` }}
            />
            {waiting > 0 ? (
              <span
                className="bg-foreground/15"
                style={{ width: `${share(waiting)}%` }}
              />
            ) : null}
            <span
              className="bg-danger"
              style={{
                width: noShow > 0 ? `max(${share(noShow)}%, 3px)` : "0",
              }}
            />
          </div>
          <div className="flex justify-between gap-3 text-xs text-muted">
            <span>{showedUp} se pojavilo</span>
            {waiting > 0 ? <span>{waiting} još čeka</span> : null}
            <span>{noShow} nije</span>
          </div>
        </>
      )}
    </StatsCard>
  );
}
