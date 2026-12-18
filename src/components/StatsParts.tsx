import type { ReactNode } from "react";
import type { WeekStats } from "@/app/admin/actions/stats";

/** The card every block of the statistics page sits in. */
export function StatsCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`flex min-w-0 flex-col gap-2.5 rounded-2xl border border-accent-muted/25 bg-surface p-3.5 ${className}`}
    >
      {children}
    </section>
  );
}

/** What a card says when it has nothing to draw. */
export function StatsNote({ children }: { children: ReactNode }) {
  return <p className="text-[13px] text-muted">{children}</p>;
}

/** Small label that opens a group of cards. */
export function StatsSectionLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="mt-2 text-xs font-normal uppercase tracking-[0.06em] text-muted">
      {children}
    </h2>
  );
}

/** Stands in for a card's content while its numbers load. */
export function StatsLoadingBlock({ className = "h-16" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-xl bg-accent-muted/10 ${className}`}
    />
  );
}

/** The pill used for the small in-card choices and the employee filter. */
export const statsChipClass = (active: boolean) =>
  `rounded-full border transition ${
    active
      ? "border-accent bg-accent-muted/20 text-foreground"
      : "border-accent-muted/40 text-muted hover:border-accent hover:text-foreground"
  }`;

/** Cards settle one after another, this far apart. */
const TILE_STEP_MS = 40;

// The value is keyed by what it says, so only a value that changed settles in
// again when the period does.
const Tile = ({
  label,
  value,
  aside,
  order,
}: {
  label: string;
  value: string;
  aside?: string;
  order: number;
}) => (
  <div className="min-w-0 rounded-2xl border border-accent-muted/25 bg-surface px-3.5 py-3">
    <p className="text-xs text-muted">{label}</p>
    <p
      key={`${value}|${aside ?? ""}`}
      className="settle-in mt-0.5 text-xl font-semibold leading-tight"
      style={{ animationDelay: `${order * TILE_STEP_MS}ms` }}
    >
      {value}
      {aside ? (
        <span className="text-[13px] font-normal text-muted"> · {aside}</span>
      ) : null}
    </p>
  </div>
);

/** The four numbers at the top: two by two on a phone, in a row on desktop. */
export function StatsTiles({ stats }: { stats: WeekStats }) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      <Tile label="Zarada" value={stats.totalEarningsLabel} order={0} />
      <Tile
        label="Rezervacije"
        value={String(stats.totalReservations)}
        order={1}
      />
      <Tile
        label="Prosek radnog dana"
        value={stats.avgReservationsLabel}
        aside={stats.avgEarningsLabel}
        order={2}
      />
      <Tile
        label="Pojavili se"
        value={String(stats.showedUp)}
        aside={`${stats.noShow} nije`}
        order={3}
      />
    </div>
  );
}
