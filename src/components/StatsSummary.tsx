import type { WeekStatBreakdown, WeekStats } from "@/app/admin/actions/stats";

const StatCard = ({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) => (
  <div className="rounded-xl border bg-surface border-accent-muted/20 px-3 py-3">
    <p className="text-xs text-muted">{label}</p>
    <p className="mt-1 text-2xl font-semibold leading-tight">{value}</p>
    {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
  </div>
);

const ShowedCard = ({
  showedUp,
  noShow,
}: {
  showedUp: number;
  noShow: number;
}) => (
  <div className="rounded-xl border bg-surface border-accent-muted/20 px-3 py-3">
    <p className="text-xs text-muted">Pojavili se / nisu se pojavili</p>
    <p className="mt-1 text-2xl font-semibold leading-tight">
      <span style={{ color: "var(--success)" }}>{showedUp}</span>
      {" / "}
      <span className="text-danger">{noShow}</span>
    </p>
  </div>
);

export function StatsSummaryCards({
  stats,
  showTopService = true,
}: {
  stats: WeekStats;
  showTopService?: boolean;
}) {
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      <StatCard
        label="Rezervacije"
        value={String(stats.totalReservations)}
      />
      <StatCard label="Zarada" value={stats.totalEarningsLabel} />
      <StatCard
        label="Prosek radnog dana"
        value={stats.avgReservationsLabel}
        hint={stats.avgEarningsLabel}
      />
      <ShowedCard showedUp={stats.showedUp} noShow={stats.noShow} />
      {showTopService ? (
        <StatCard
          label="Najčešća usluga"
          value={stats.topService?.name ?? "—"}
          hint={
            stats.topService
              ? `${stats.topService.count} · ${stats.topService.earningsLabel}`
              : undefined
          }
        />
      ) : null}
    </div>
  );
}

export function StatsServiceList({
  title = "Usluge",
  items,
}: {
  title?: string;
  items: WeekStatBreakdown[];
}) {
  if (items.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="text-lg font-semibold">{title}</h3>
      <ul className="mt-3 grid gap-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-xl border bg-surface border-accent-muted/20 px-3 py-3 text-sm"
          >
            <span className="min-w-0">
              <span className="font-medium text-foreground">{item.name}</span>
              <span className="mt-0.5 block text-xs text-muted">
                {item.totalReservations} rezervacija
              </span>
            </span>
            <span className="shrink-0 font-medium text-foreground">
              {item.totalEarningsLabel}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
