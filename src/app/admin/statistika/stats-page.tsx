"use client";

import { useEffect, useRef, useState } from "react";
import {
  getStatsInsights,
  getWeekStats,
  type StatsInsights,
  type StatsRange,
  type WeekStats,
  type WeekStatsInput,
} from "@/app/admin/actions/stats";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import { StatsBreakdownCard } from "@/components/StatsBreakdownCard";
import { StatsComparisonCard } from "@/components/StatsComparisonCard";
import { errorText } from "@/lib/error-text";
import { onIdle } from "@/lib/idle";
import { StatsDayPickerDialog } from "@/components/StatsDayPickerDialog";
import {
  StatsHoursCard,
  StatsNoShowCard,
  StatsWeekdayCard,
} from "@/components/StatsInsightCards";
import {
  StatsCard,
  StatsNote,
  StatsSectionLabel,
  StatsTiles,
  statsChipClass,
} from "@/components/StatsParts";
import { StatsServiceList, StatsSummaryCards } from "@/components/StatsSummary";
import { StatsTrendCard } from "@/components/StatsTrendCard";
import { formatDayLabel } from "@/lib/booking";
import { previousPeriodTitle } from "@/lib/stats-insights";

/** What the period row picks: a ready-made period, own dates, or one day. */
type Mode = StatsRange | "custom" | "day";

const MODE_OPTIONS: { id: Mode; label: string }[] = [
  { id: "7", label: "7 dana" },
  { id: "30", label: "30 dana" },
  { id: "all", label: "Od početka" },
  { id: "custom", label: "Od – do" },
  { id: "day", label: "Dan" },
];

/** Periods cheap enough to load ahead of the tap. */
const PRELOADED_RANGES: StatsRange[] = ["7", "30"];

/** Services listed before "Prikaži sve usluge". */
const SERVICE_ROWS = 4;

type EmployeeRef = { id: string; name: string };

/** One thing to ask the server for, and the name it is cached under. */
type StatsRequest = { key: string; input: WeekStatsInput };

const rangeRequest = (
  range: StatsRange,
  staffId: string | null,
): StatsRequest => ({
  key: `r:${range}:${staffId ?? ""}`,
  input: { range, employeeId: staffId ?? undefined },
});

const customRequest = (
  from: string,
  to: string,
  staffId: string | null,
): StatsRequest => ({
  key: `c:${from}:${to}:${staffId ?? ""}`,
  input: { from, to, employeeId: staffId ?? undefined },
});

const dayRequest = (day: string, staffId: string | null): StatsRequest => ({
  key: `d:${day}:${staffId ?? ""}`,
  input: { day, employeeId: staffId ?? undefined },
});

/** "Od početka" has nothing before it to compare with. */
const hasPreviousPeriod = (key: string) => !key.startsWith("r:all:");

const fetchMessage = (error: unknown) =>
  errorText(error, "Greška pri učitavanju.");

/** Answers kept by key, so a period seen once shows at once the next time. */
function useKeyedLoader<Value>(
  initialData: Partial<Record<string, Value>>,
  initialErrors: Partial<Record<string, string>> = {},
) {
  const [data, setData] = useState(initialData);
  const [errors, setErrors] = useState(initialErrors);
  const inflight = useRef(new Set<string>());

  const load = (key: string, fetcher: () => Promise<Value>, force = false) => {
    if (inflight.current.has(key)) return;
    if (!force && data[key]) return;
    inflight.current.add(key);
    fetcher()
      .then((value) => {
        setData((current) => ({ ...current, [key]: value }));
        setErrors((current) => {
          if (!(key in current)) return current;
          const next = { ...current };
          delete next[key];
          return next;
        });
      })
      .catch((error: unknown) => {
        setErrors((current) => ({ ...current, [key]: fetchMessage(error) }));
      })
      .finally(() => {
        inflight.current.delete(key);
      });
  };

  return { data, errors, load };
}

const periodChipClass = (active: boolean) =>
  `shrink-0 whitespace-nowrap rounded-full border px-2 py-2 text-[13px] transition min-[380px]:px-2.5 sm:px-4 sm:text-sm ${
    active
      ? "border-accent bg-accent font-semibold text-on-accent"
      : "border-accent-muted/40 text-foreground hover:border-accent"
  }`;

const dateButtonClass = (active: boolean) =>
  `rounded-full border px-4 py-2 text-sm transition ${
    active
      ? "border-accent bg-accent text-on-accent"
      : "border-accent-muted/30 bg-surface text-muted hover:border-accent hover:text-accent-text"
  }`;

const RetryMessage = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) => (
  <p className="settle-in rounded-2xl border border-danger/30 bg-surface px-3.5 py-3 text-sm text-danger">
    {message}{" "}
    <button
      type="button"
      onClick={onRetry}
      className="underline underline-offset-4"
    >
      Pokušaj ponovo
    </button>
  </p>
);

export function StatsPage({
  stats: initial = null,
  insights: initialInsights = null,
  loadError = "",
  employees = [],
}: {
  stats?: WeekStats | null;
  insights?: StatsInsights | null;
  loadError?: string;
  employees?: EmployeeRef[];
}) {
  const showStaffFilter = employees.length > 1;
  const initialRequest = rangeRequest("7", null);
  const [staffFilterId, setStaffFilterId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("7");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [openPicker, setOpenPicker] = useState<"from" | "to" | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const statsStore = useKeyedLoader<WeekStats>(
    initial ? { [initialRequest.key]: initial } : {},
    loadError ? { [initialRequest.key]: loadError } : {},
  );
  const insightsStore = useKeyedLoader<StatsInsights>(
    initialInsights ? { [initialRequest.key]: initialInsights } : {},
  );
  // What the period view last showed. It stays on screen, dimmed, while the
  // next period loads, so the page changes in place instead of giving way to
  // a skeleton.
  const [shown, setShown] = useState<{
    request: StatsRequest;
    stats: WeekStats;
  } | null>(() => (initial ? { request: initialRequest, stats: initial } : null));

  const active: StatsRequest | null =
    mode === "day"
      ? selectedDay
        ? dayRequest(selectedDay, staffFilterId)
        : null
      : mode === "custom"
        ? from && to
          ? customRequest(from, to, staffFilterId)
          : null
        : rangeRequest(mode, staffFilterId);
  const activeKey = active?.key ?? "";

  const loadStats = (request: StatsRequest, force = false) =>
    statsStore.load(request.key, () => getWeekStats(request.input), force);
  const loadInsights = (request: StatsRequest, force = false) =>
    insightsStore.load(
      request.key,
      () => getStatsInsights(request.input),
      force,
    );

  useEffect(() => {
    if (!active) return;
    loadStats(active);
    if (mode === "day") return;
    loadInsights(active);
    if (mode === "custom") return;
    // The short periods load behind it, so switching to one is instant. They
    // wait until the page is idle: Server Actions run one at a time, so
    // starting them at once would hold up whatever is tapped first. "Od
    // početka" reads the whole history and loads when it is picked.
    const preload = () => {
      for (const range of PRELOADED_RANGES) {
        if (range !== mode) loadStats(rangeRequest(range, staffFilterId));
      }
    };
    return onIdle(preload);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key names everything the request depends on
  }, [activeKey, mode]);

  const selectMode = (next: Mode) => {
    setMode(next);
    setOpenPicker(null);
    setCalendarOpen(false);
    // Picking the period that failed to load asks for it again.
    if (next !== "custom" && next !== "day") {
      loadStats(rangeRequest(next, staffFilterId));
    }
  };

  const setCustomRange = (pickedFrom: string, pickedTo: string) => {
    const swap = pickedFrom && pickedTo && pickedFrom > pickedTo;
    setFrom(swap ? pickedTo : pickedFrom);
    setTo(swap ? pickedFrom : pickedTo);
  };

  const selectDay = (dateKey: string) => {
    setCalendarOpen(false);
    setSelectedDay(dateKey);
  };

  const closeDay = () => {
    setSelectedDay(null);
    setCalendarOpen(false);
  };

  const periodMode = mode !== "day";
  const current = periodMode && active ? statsStore.data[active.key] : undefined;
  if (current && active && shown?.stats !== current) {
    setShown({ request: active, stats: current });
  }
  const display = current ?? shown?.stats;
  // The request behind the data on screen, not behind the period just picked.
  const displayRequest = current && active ? active : (shown?.request ?? null);
  const displayKey = displayRequest?.key ?? "";
  const activeError = activeKey ? statsStore.errors[activeKey] : undefined;
  const periodPending = Boolean(active && !current && !activeError && display);
  const displayInsights = displayKey ? insightsStore.data[displayKey] : undefined;
  const insightsError = displayKey ? insightsStore.errors[displayKey] : undefined;
  const retryInsights = () => {
    if (displayRequest) loadInsights(displayRequest, true);
  };
  const earliestDate = display?.earliestDate ?? initial?.earliestDate;
  const mixedCurrencies = Boolean(
    display && display.totalRsd > 0 && display.totalEur > 0,
  );

  const dayStats = mode === "day" && active ? statsStore.data[active.key] : undefined;
  const dayMessage = mode === "day" ? activeError : undefined;
  const dayEmpty = Boolean(dayStats && dayStats.totalReservations === 0);

  return (
    <AdminPageFrame title="Statistika">
      <div className="grid gap-3">
        <div
          role="group"
          aria-label="Period"
          className="-m-0.5 flex gap-1 overflow-x-auto p-0.5 [scrollbar-width:none] sm:gap-1.5 [&::-webkit-scrollbar]:hidden"
        >
          {MODE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={mode === option.id}
              onClick={() => selectMode(option.id)}
              className={periodChipClass(mode === option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>

        {mode === "custom" ? (
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-muted">Od</span>
            <button
              type="button"
              onClick={() =>
                setOpenPicker((picker) => (picker === "from" ? null : "from"))
              }
              className={`px-3 py-1.5 ${statsChipClass(
                openPicker === "from" || Boolean(from),
              )}`}
            >
              {from ? formatDayLabel(from).date : "Izaberi dan"}
            </button>
            <span className="text-muted">Do</span>
            <button
              type="button"
              onClick={() =>
                setOpenPicker((picker) => (picker === "to" ? null : "to"))
              }
              className={`px-3 py-1.5 ${statsChipClass(
                openPicker === "to" || Boolean(to),
              )}`}
            >
              {to ? formatDayLabel(to).date : "Izaberi dan"}
            </button>
            {openPicker ? (
              <StatsDayPickerDialog
                title={openPicker === "from" ? "Od" : "Do"}
                earliestDate={earliestDate}
                selectedDay={openPicker === "from" ? from || null : to || null}
                onSelect={(dateKey) => {
                  if (openPicker === "from") setCustomRange(dateKey, to);
                  else setCustomRange(from, dateKey);
                  setOpenPicker(null);
                }}
                onClose={() => setOpenPicker(null)}
              />
            ) : null}
          </div>
        ) : null}

        {showStaffFilter ? (
          <div
            role="group"
            aria-label="Zaposleni"
            className="flex flex-wrap gap-1.5 text-[13px]"
          >
            <button
              type="button"
              aria-pressed={staffFilterId === null}
              onClick={() => setStaffFilterId(null)}
              className={`px-3 py-1.5 ${statsChipClass(staffFilterId === null)}`}
            >
              Svi
            </button>
            {employees.map((employee) => (
              <button
                key={employee.id}
                type="button"
                aria-pressed={staffFilterId === employee.id}
                onClick={() => setStaffFilterId(employee.id)}
                className={`px-3 py-1.5 ${statsChipClass(
                  staffFilterId === employee.id,
                )}`}
              >
                {employee.name}
              </button>
            ))}
          </div>
        ) : null}

        {mode === "day" ? (
          <div className="rounded-2xl border border-accent-muted/25 bg-surface p-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-base font-semibold">Pogledaj za dan</h2>
              <button
                type="button"
                onClick={() => setCalendarOpen((open) => !open)}
                className={dateButtonClass(calendarOpen || Boolean(selectedDay))}
              >
                {selectedDay ? formatDayLabel(selectedDay).date : "Izaberi dan"}
              </button>
              {selectedDay ? (
                <button
                  type="button"
                  onClick={closeDay}
                  className={dateButtonClass(false)}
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
            {active && !dayStats && dayMessage ? (
              <p className="mt-3 text-sm text-danger">
                {dayMessage}{" "}
                <button
                  type="button"
                  onClick={() => loadStats(active, true)}
                  className="underline underline-offset-4"
                >
                  Pokušaj ponovo
                </button>
              </p>
            ) : null}
            {active && !dayStats && !dayMessage ? (
              <div className="mt-3">
                <AdminSkeleton rows={3} />
              </div>
            ) : null}
            {dayStats ? (
              dayEmpty ? (
                <p className="mt-4 rounded-xl border border-accent-muted/20 bg-surface px-3 py-3 text-sm text-muted">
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
        ) : !active ? (
          <StatsCard>
            <StatsNote>
              Izaberi početni i krajnji dan da vidiš statistiku za taj period.
            </StatsNote>
          </StatsCard>
        ) : !current && activeError ? (
          <RetryMessage
            message={activeError}
            onRetry={() => loadStats(active, true)}
          />
        ) : !display ? (
          <AdminSkeleton rows={6} />
        ) : (
          <div
            aria-busy={periodPending}
            className={`grid gap-3 transition-opacity duration-200 ${
              periodPending ? "opacity-50" : ""
            }`}
          >
            {mode !== "custom" && display.rangeLabel ? (
              <p className="text-xs text-muted">{display.rangeLabel}</p>
            ) : null}

            <StatsTiles stats={display} />

            <StatsTrendCard
              days={display.days}
              weekly={display.daySpan > 90}
              rangeLabel={display.rangeLabel}
              totalEarningsLabel={display.totalEarningsLabel}
              totalReservations={display.totalReservations}
              animateKey={displayKey}
            />

            {display.byEmployee || display.byService.length > 0 ? (
              <div
                className={`grid gap-3 lg:items-start ${
                  display.byEmployee && display.byService.length > 0
                    ? "lg:grid-cols-2"
                    : ""
                }`}
              >
                {display.byEmployee ? (
                  <StatsBreakdownCard
                    title="Po zaposlenom"
                    items={display.byEmployee}
                    mixedCurrencies={mixedCurrencies}
                  />
                ) : null}
                {display.byService.length > 0 ? (
                  <StatsBreakdownCard
                    title="Po usluzi"
                    items={display.byService}
                    mixedCurrencies={mixedCurrencies}
                    limit={SERVICE_ROWS}
                    showAllLabel="Prikaži sve usluge"
                  />
                ) : null}
              </div>
            ) : null}

            <StatsSectionLabel>Šta brojke kažu</StatsSectionLabel>
            <div className="grid gap-3 lg:grid-cols-3 lg:items-start">
              <StatsWeekdayCard
                weekdays={display.weekdays ?? displayInsights?.weekdays ?? null}
                error={insightsError}
                onRetry={retryInsights}
              />
              <StatsHoursCard
                insights={displayInsights ?? null}
                error={insightsError}
                onRetry={retryInsights}
              />
              <StatsNoShowCard stats={display} />
            </div>

            {hasPreviousPeriod(displayKey) ? (
              <>
                <StatsSectionLabel>
                  {previousPeriodTitle(display.daySpan)}
                </StatsSectionLabel>
                <StatsComparisonCard
                  stats={display}
                  previous={displayInsights?.previous ?? null}
                  error={insightsError}
                  onRetry={retryInsights}
                />
              </>
            ) : null}
          </div>
        )}
      </div>
    </AdminPageFrame>
  );
}
