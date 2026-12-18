"use client";

import { useEffect, useRef, useState } from "react";
import {
  getWeekStats,
  type StatsRange,
  type WeekStatBreakdown,
  type WeekStats,
} from "@/app/admin/actions/stats";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import { AdminWeekChart } from "@/components/AdminWeekChart";
import { SegmentedControl } from "@/components/SegmentedControl";
import { StatsDayPickerDialog } from "@/components/StatsDayPickerDialog";
import { StatsServiceList, StatsSummaryCards } from "@/components/StatsSummary";
import { formatDayLabel } from "@/lib/booking";

const RANGE_OPTIONS: { id: StatsRange; label: string; title: string }[] = [
  { id: "7", label: "7 dana", title: "Poslednjih 7 dana" },
  { id: "30", label: "30 dana", title: "Poslednjih 30 dana" },
  { id: "all", label: "Od početka", title: "Od početka" },
];

type ViewMode = "day" | "period";

const VIEW_OPTIONS: { id: ViewMode; label: string }[] = [
  { id: "period", label: "Period" },
  { id: "day", label: "Dan" },
];

type EmployeeRef = { id: string; name: string };

const Chevron = ({ open }: { open: boolean }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden
    className={`h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`}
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

const BreakdownSection = ({
  title,
  items,
}: {
  title: string;
  items: WeekStatBreakdown[];
}) => {
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <div className="mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 grid gap-3">
        {items.map((item) => {
          const open = openIds.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-expanded={open}
              data-press="soft"
              onClick={() => toggle(item.id)}
              className="rounded-xl border bg-surface border-accent-muted/20 px-3 py-3 text-left transition hover:border-accent"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-medium">{item.name}</h3>
                <Chevron open={open} />
              </div>
              {!open ? (
                <p className="mt-1 text-xs text-muted">Dodirni za detalje</p>
              ) : null}
              {open ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted">Ukupno</p>
                    <p className="mt-1 text-sm font-medium">
                      {item.totalReservations} rezervacija ·{" "}
                      {item.totalEarningsLabel}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Prosek radnog dana</p>
                    <p className="mt-1 text-sm font-medium">
                      {item.avgReservationsLabel} rezervacija ·{" "}
                      {item.avgEarningsLabel}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">
                      Pojavili se / nisu se pojavili
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      <span style={{ color: "var(--success)" }}>{item.showedUp}</span>
                      {" / "}
                      <span className="text-danger">{item.noShow}</span>
                    </p>
                  </div>
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const rangeButtonClass = (active: boolean) =>
  `rounded-full border px-4 py-2 text-sm transition ${
    active
      ? "border-accent bg-accent text-on-accent"
      : "border-accent-muted/30 bg-surface text-muted hover:border-accent hover:text-accent-text"
  }`;

const staffChipClass = (active: boolean) =>
  `rounded-lg border px-3 py-1.5 text-sm transition ${
    active
      ? "border-accent bg-accent-muted/20 text-foreground"
      : "border-accent-muted/40 text-muted hover:bg-accent-muted/20 hover:text-foreground"
  }`;

const fetchMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Greška pri učitavanju.";

const staffCacheKey = (base: string, staffId: string | null) =>
  staffId ? `${base}:${staffId}` : base;

export function StatsPage({
  stats: initial = null,
  loadError = "",
  employees = [],
}: {
  stats?: WeekStats | null;
  loadError?: string;
  employees?: EmployeeRef[];
}) {
  const showStaffFilter = employees.length > 1;
  const [staffFilterId, setStaffFilterId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("period");
  const [range, setRange] = useState<StatsRange | null>("7");
  const [cache, setCache] = useState<Partial<Record<string, WeekStats>>>(() =>
    initial ? { [staffCacheKey("7", null)]: initial } : {},
  );
  const [rangeError, setRangeError] = useState<Partial<Record<string, string>>>(
    () => (loadError ? { [staffCacheKey("7", null)]: loadError } : {}),
  );
  const inflight = useRef<Partial<Record<string, Promise<void>>>>({});
  // What the period view last showed. It stays on screen, dimmed, while the
  // next period loads, so the charts change in place instead of giving way
  // to a skeleton.
  const [shown, setShown] = useState<{
    key: string;
    stats: WeekStats;
    sideValues: boolean;
  } | null>(() =>
    initial
      ? { key: staffCacheKey("7", null), stats: initial, sideValues: false }
      : null,
  );
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [openPicker, setOpenPicker] = useState<"from" | "to" | null>(null);
  const [customCache, setCustomCache] = useState<
    Partial<Record<string, WeekStats>>
  >({});
  const [customError, setCustomError] = useState<Partial<Record<string, string>>>(
    {},
  );
  const customInflight = useRef<Partial<Record<string, Promise<void>>>>({});
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayCache, setDayCache] = useState<Partial<Record<string, WeekStats>>>(
    {},
  );
  const [dayError, setDayError] = useState<Partial<Record<string, string>>>({});
  const dayInflight = useRef<Partial<Record<string, Promise<void>>>>({});

  const customBaseKey = from && to ? `${from}:${to}` : "";
  const customKey = customBaseKey
    ? staffCacheKey(customBaseKey, staffFilterId)
    : "";
  const customActive = Boolean(customBaseKey);
  const rangeKey = range ? staffCacheKey(range, staffFilterId) : "";
  const dayKey = selectedDay
    ? staffCacheKey(selectedDay, staffFilterId)
    : "";

  const loadRange = (next: StatsRange, staffId: string | null) => {
    const key = staffCacheKey(next, staffId);
    if (cache[key] || inflight.current[key]) return;
    inflight.current[key] = getWeekStats({
      range: next,
      employeeId: staffId ?? undefined,
    })
      .then((data) => {
        setCache((current) => ({ ...current, [key]: data }));
        setRangeError((current) => {
          const copy = { ...current };
          delete copy[key];
          return copy;
        });
      })
      .catch((error: unknown) => {
        setRangeError((current) => ({
          ...current,
          [key]: fetchMessage(error),
        }));
      })
      .finally(() => {
        delete inflight.current[key];
      });
  };

  const loadCustom = (
    nextFrom: string,
    nextTo: string,
    staffId: string | null,
  ) => {
    const base = `${nextFrom}:${nextTo}`;
    const key = staffCacheKey(base, staffId);
    if (customCache[key] || customInflight.current[key]) return;
    customInflight.current[key] = getWeekStats({
      from: nextFrom,
      to: nextTo,
      employeeId: staffId ?? undefined,
    })
      .then((data) => {
        setCustomCache((current) => ({ ...current, [key]: data }));
        setCustomError((current) => {
          const next = { ...current };
          delete next[key];
          return next;
        });
      })
      .catch((error: unknown) => {
        setCustomError((current) => ({
          ...current,
          [key]: fetchMessage(error),
        }));
      })
      .finally(() => {
        delete customInflight.current[key];
      });
  };

  const loadDay = (dateKey: string, staffId: string | null) => {
    const key = staffCacheKey(dateKey, staffId);
    if (dayCache[key] || dayInflight.current[key]) return;
    dayInflight.current[key] = getWeekStats({
      day: dateKey,
      employeeId: staffId ?? undefined,
    })
      .then((data) => {
        setDayCache((current) => ({ ...current, [key]: data }));
        setDayError((current) => {
          const next = { ...current };
          delete next[key];
          return next;
        });
      })
      .catch((error: unknown) => {
        setDayError((current) => ({
          ...current,
          [key]: fetchMessage(error),
        }));
      })
      .finally(() => {
        delete dayInflight.current[key];
      });
  };

  useEffect(() => {
    if (viewMode !== "period") return;
    if (customBaseKey) {
      loadCustom(from, to, staffFilterId);
      return;
    }
    if (range) loadRange(range, staffFilterId);
    // The other periods load behind it, so switching to one is instant.
    for (const option of RANGE_OPTIONS) {
      if (option.id !== range) loadRange(option.id, staffFilterId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when staff/range/custom changes
  }, [staffFilterId, range, customBaseKey, viewMode]);

  useEffect(() => {
    if (viewMode !== "day" || !selectedDay) return;
    loadDay(selectedDay, staffFilterId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staffFilterId, selectedDay, viewMode]);

  const setCustomRange = (pickedFrom: string, pickedTo: string) => {
    const swap = pickedFrom && pickedTo && pickedFrom > pickedTo;
    const nextFrom = swap ? pickedTo : pickedFrom;
    const nextTo = swap ? pickedFrom : pickedTo;
    setFrom(nextFrom);
    setTo(nextTo);
    if (!nextFrom || !nextTo) return;
    setRange(null);
    loadCustom(nextFrom, nextTo, staffFilterId);
  };

  const selectRange = (next: StatsRange) => {
    setRange(next);
    setFrom("");
    setTo("");
    setOpenPicker(null);
    loadRange(next, staffFilterId);
  };

  const selectDay = (dateKey: string) => {
    setCalendarOpen(false);
    if (selectedDay === dateKey) return;
    setSelectedDay(dateKey);
    loadDay(dateKey, staffFilterId);
  };

  const closeDay = () => {
    setSelectedDay(null);
    setCalendarOpen(false);
  };

  const stats = customActive
    ? customCache[customKey]
    : rangeKey
      ? cache[rangeKey]
      : undefined;
  const activeKey = customActive ? customKey : rangeKey;
  const sideValues = customActive || range !== "7";
  if (stats && shown?.stats !== stats) {
    setShown({ key: activeKey, stats, sideValues });
  }
  const display = stats ?? shown?.stats;
  // Names the data on screen: the charts play again when it changes.
  const displayKey = stats ? activeKey : (shown?.key ?? activeKey);
  // The layout goes with the data on screen, not with the period just picked.
  const chartSideValues = stats ? sideValues : (shown?.sideValues ?? sideValues);
  const dayStats = dayKey ? dayCache[dayKey] : undefined;
  const activeOption = RANGE_OPTIONS.find((option) => option.id === range);
  const activeError = customActive
    ? customError[customKey]
    : rangeKey
      ? rangeError[rangeKey]
      : undefined;
  const dayMessage = dayKey ? dayError[dayKey] : undefined;
  const earliestDate = stats?.earliestDate ?? initial?.earliestDate;
  const rangeSubtitle = customActive
    ? (stats?.rangeLabel ?? "")
    : `${activeOption?.title ?? ""}${
        stats?.rangeLabel ? ` · ${stats.rangeLabel}` : ""
      }`;
  const periodPending = !stats && !activeError && Boolean(display);
  const periodEmpty = Boolean(display && display.totalReservations === 0);
  const dayEmpty = Boolean(dayStats && dayStats.totalReservations === 0);

  return (
    <AdminPageFrame title="Statistika">
      <SegmentedControl
        label="Prikaz"
        options={VIEW_OPTIONS}
        value={viewMode}
        onChange={setViewMode}
        className="mb-5"
      />

      {showStaffFilter ? (
        <div className="mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStaffFilterId(null)}
            className={staffChipClass(staffFilterId === null)}
          >
            Svi
          </button>
          {employees.map((employee) => (
            <button
              key={employee.id}
              type="button"
              onClick={() => setStaffFilterId(employee.id)}
              className={staffChipClass(staffFilterId === employee.id)}
            >
              {employee.name}
            </button>
          ))}
        </div>
      ) : null}

      {viewMode === "day" ? (
        <div className="rounded-2xl border border-accent-muted/20 bg-surface p-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold">Pogledaj za dan</h2>
            <button
              type="button"
              onClick={() => setCalendarOpen((open) => !open)}
              className={rangeButtonClass(calendarOpen || Boolean(selectedDay))}
            >
              {selectedDay
                ? formatDayLabel(selectedDay).date
                : "Izaberi dan"}
            </button>
            {selectedDay ? (
              <button
                type="button"
                onClick={closeDay}
                className={rangeButtonClass(false)}
              >
                Zatvori
              </button>
            ) : null}
          </div>
          {calendarOpen ? (
            <StatsDayPickerDialog
              selectedDay={selectedDay}
              onSelect={selectDay}
              onClose={() => setCalendarOpen(false)}
            />
          ) : null}
          {selectedDay && !dayStats && dayMessage ? (
            <p className="mt-3 text-sm text-danger">{dayMessage}</p>
          ) : null}
          {selectedDay && !dayStats && !dayMessage ? (
            <div className="mt-3">
              <AdminSkeleton rows={3} />
            </div>
          ) : null}
          {selectedDay && dayStats ? (
            dayEmpty ? (
              <p className="mt-4 rounded-xl border bg-surface border-accent-muted/20 px-3 py-3 text-sm text-muted">
                Nema podataka za ovaj dan.
              </p>
            ) : (
              <>
                <StatsSummaryCards stats={dayStats} showTopService={false} />
                <StatsServiceList items={dayStats.byService} />
              </>
            )
          ) : null}
          {!selectedDay && !calendarOpen ? (
            <p className="mt-3 text-sm text-muted">
              Izaberi dan da vidiš pregled rezervacija i zarade.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-6">
          <div className="rounded-2xl border border-accent-muted/20 bg-surface p-4">
            <h2 className="text-lg font-semibold">Period</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {RANGE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => selectRange(option.id)}
                  className={rangeButtonClass(
                    !customActive && range === option.id,
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <div className="grid gap-1 text-sm">
                <span className="text-muted">Od</span>
                <button
                  type="button"
                  onClick={() =>
                    setOpenPicker((current) =>
                      current === "from" ? null : "from",
                    )
                  }
                  className={rangeButtonClass(
                    openPicker === "from" || Boolean(from),
                  )}
                >
                  {from ? formatDayLabel(from).date : "Izaberi dan"}
                </button>
              </div>
              <div className="grid gap-1 text-sm">
                <span className="text-muted">Do</span>
                <button
                  type="button"
                  onClick={() =>
                    setOpenPicker((current) =>
                      current === "to" ? null : "to",
                    )
                  }
                  className={rangeButtonClass(
                    openPicker === "to" || Boolean(to),
                  )}
                >
                  {to ? formatDayLabel(to).date : "Izaberi dan"}
                </button>
              </div>
            </div>
            {openPicker ? (
              <StatsDayPickerDialog
                title={openPicker === "from" ? "Od" : "Do"}
                earliestDate={earliestDate}
                selectedDay={
                  openPicker === "from" ? from || null : to || null
                }
                onSelect={(dateKey) => {
                  if (openPicker === "from") setCustomRange(dateKey, to);
                  else setCustomRange(from, dateKey);
                  setOpenPicker(null);
                }}
                onClose={() => setOpenPicker(null)}
              />
            ) : null}
            {rangeSubtitle ? (
              <p className="mt-3 text-sm text-muted">{rangeSubtitle}</p>
            ) : null}
          </div>

          {!stats && activeError ? (
            <p className="settle-in rounded-xl border bg-surface border-danger/30 px-3 py-3 text-sm text-danger">
              {activeError}
            </p>
          ) : !display ? (
            <AdminSkeleton rows={6} />
          ) : periodEmpty ? (
            <p
              className={`rounded-xl border bg-surface border-accent-muted/20 px-3 py-3 text-sm text-muted transition-opacity duration-200 ${
                periodPending ? "opacity-50" : ""
              }`}
            >
              Nema podataka za ovaj period.
            </p>
          ) : (
            <div
              aria-busy={periodPending}
              className={`grid gap-6 transition-opacity duration-200 ${
                periodPending ? "opacity-50" : ""
              }`}
            >
              <div className="rounded-2xl border border-accent-muted/20 bg-surface p-4">
                <h2 className="mb-3 text-lg font-semibold">Trend</h2>
                <div className="grid gap-3">
                  <AdminWeekChart
                    title="Rezervacije"
                    sideValues={chartSideValues}
                    animateKey={displayKey}
                    points={display.days.map((day) => ({
                      label: day.label,
                      value: day.reservations,
                      caption: String(day.reservations),
                      today: day.coversToday,
                    }))}
                  />
                  <AdminWeekChart
                    title={chartSideValues ? "Zarada u hiljadama" : "Zarada"}
                    sideValues={chartSideValues}
                    animateKey={displayKey}
                    points={display.days.map((day) => ({
                      label: day.label,
                      value: day.earnings,
                      caption:
                        day.earnings === 0
                          ? "0"
                          : day.earningsLabel.replace(/ RSD| EUR/g, ""),
                      today: day.coversToday,
                    }))}
                  />
                </div>
              </div>

              <div>
                <h2 className="text-lg font-semibold">Pregled</h2>
                <StatsSummaryCards stats={display} />
              </div>

              {display.byService.length > 0 ? (
                <BreakdownSection
                  key={`service-${displayKey}`}
                  title="Po usluzi"
                  items={display.byService}
                />
              ) : null}
            </div>
          )}
        </div>
      )}
    </AdminPageFrame>
  );
}
