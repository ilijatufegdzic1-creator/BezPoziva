"use client";

import {
  type Employee,
  formatDayLabel,
  isWorkingDay,
} from "@/lib/booking";

const SLOT_STEP_MS = 18;
const SLOT_MAX_DELAY_MS = 270;

type DaysStepProps = {
  selectedName: string;
  bookingDuration?: number;
  visibleDays: string[];
  dayCount: number;
  horizonDays: number;
  lastDateLabel: string;
  selectedDate: string;
  selectedDateLabel: string;
  selectedStaffId: string | null;
  activeSelectedIds: string[];
  employees: Employee[];
  closedDays: string[];
  availableSlots: string[];
  daysError: string;
  promoWeekdayHint: string;
  refreshing: boolean;
  onSelectDay: (dateKey: string) => void;
  onShowMoreDays: () => void;
  onSelectSlot: (slot: string) => void;
};

export function DaysStep({
  selectedName,
  bookingDuration,
  visibleDays,
  dayCount,
  horizonDays,
  lastDateLabel,
  selectedDate,
  selectedDateLabel,
  selectedStaffId,
  activeSelectedIds,
  employees,
  closedDays,
  availableSlots,
  daysError,
  promoWeekdayHint,
  refreshing,
  onSelectDay,
  onShowMoreDays,
  onSelectSlot,
}: DaysStepProps) {
  return (
    <>
      {selectedName ? (
        <p className="mb-3 shrink-0 text-sm text-muted">
          {selectedName}
          {bookingDuration ? ` · ${bookingDuration} min` : ""}
        </p>
      ) : null}

      <div className="w-full min-w-0 shrink-0">
        <div className="-mx-1 flex w-full min-w-0 snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
          {visibleDays.map((dateKey) => {
            const label = formatDayLabel(dateKey);
            const working = isWorkingDay(
              dateKey,
              employees,
              selectedStaffId,
              activeSelectedIds,
              closedDays,
            );
            const selected = selectedDate === dateKey;

            return (
              <button
                type="button"
                key={dateKey}
                disabled={!working}
                onClick={() => onSelectDay(dateKey)}
                className={`snap-start w-[4.75rem] shrink-0 rounded-2xl border px-3 py-3 text-center transition ${
                  selected
                    ? "border-accent bg-accent text-on-accent"
                    : working
                      ? "border-accent-muted/30 bg-surface hover:border-accent"
                      : "cursor-not-allowed border-muted bg-background text-muted opacity-60"
                }`}
              >
                <p className="text-xs uppercase tracking-wide">{label.short}</p>
                <p className="mt-1 text-lg font-semibold">{label.day}</p>
                <p className="text-xs">{label.month}</p>
              </button>
            );
          })}
        </div>

        {dayCount < horizonDays ? (
          <button
            type="button"
            onClick={onShowMoreDays}
            className="mt-3 w-full rounded-full border border-accent-muted/30 px-4 py-3 text-sm transition hover:border-accent"
          >
            Prikaži još dana
          </button>
        ) : (
          <p className="mt-3 text-center text-sm text-muted">
            Rezervacije su moguće do {lastDateLabel}.
          </p>
        )}
        {promoWeekdayHint ? (
          <p className="mt-2 text-sm text-muted">{promoWeekdayHint}</p>
        ) : null}
      </div>

      {daysError ? (
        <p
          key={daysError}
          className="settle-in mt-4 rounded-xl border border-danger/30 bg-danger-tint p-3 text-sm"
        >
          {daysError}
        </p>
      ) : null}

      {selectedDate ? (
        <div
          key={selectedDate}
          className="animate-view-in mt-5 min-h-0 flex-1 overflow-y-auto"
        >
          <h3 className="mb-1 text-lg font-semibold">Dostupni termini</h3>
          <p className="mb-3 text-sm text-muted">{selectedDateLabel}</p>

          {refreshing ? (
            <p className="rounded-xl border border-accent-muted/20 bg-surface p-3 text-sm text-muted">
              Osvežavam termine…
            </p>
          ) : !isWorkingDay(
              selectedDate,
              employees,
              selectedStaffId,
              activeSelectedIds,
              closedDays,
            ) ? (
            <p className="rounded-xl border border-danger/30 bg-danger-tint p-3 text-sm">
              Salon ne radi izabranog dana.
            </p>
          ) : availableSlots.length === 0 ? (
            <p className="rounded-xl border border-accent-muted/20 bg-surface p-3 text-sm">
              Trenutno nema slobodnih termina za ovaj dan i izabrane usluge.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {availableSlots.map((slot, index) => (
                <button
                  type="button"
                  key={slot}
                  disabled={refreshing}
                  onClick={() => onSelectSlot(slot)}
                  className="settle-in rounded-lg border border-accent-muted/30 bg-surface px-3 py-3 text-sm transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-50"
                  // The times arrive one after another; a long day still
                  // finishes in well under half a second.
                  style={{
                    animationDelay: `${Math.min(index * SLOT_STEP_MS, SLOT_MAX_DELAY_MS)}ms`,
                  }}
                >
                  {slot}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </>
  );
}
