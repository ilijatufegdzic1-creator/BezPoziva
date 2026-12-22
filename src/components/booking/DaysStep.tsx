"use client";

import { useEffect, useRef } from "react";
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
  /** Whose time it is, where the salon has more than one employee. */
  staffName?: string;
  visibleDays: string[];
  /** Working days with no time left; shown, but not for choosing. */
  fullDays?: string[];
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
  /** The time „Prvi slobodan termin“ pointed at; marked among the times. */
  suggestedSlot: string;
  /** The first day with a free time; empty when there is none. */
  firstAvailableDate: string;
  onFirstAvailable: () => void;
  /** The chosen day is full and a later one has a free time. */
  hasNextAvailable?: boolean;
  onNextAvailable?: () => void;
  onSelectDay: (dateKey: string) => void;
  onSelectSlot: (slot: string) => void;
};

export function DaysStep({
  selectedName,
  bookingDuration,
  staffName = "",
  visibleDays,
  fullDays = [],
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
  suggestedSlot,
  firstAvailableDate,
  onFirstAvailable,
  hasNextAvailable = false,
  onNextAvailable,
  onSelectDay,
  onSelectSlot,
}: DaysStepProps) {
  const selectedDayRef = useRef<HTMLButtonElement>(null);

  // The chosen day may be off the edge of the strip, most of all when
  // „Prvi slobodan termin“ picked it; bring it into view.
  useEffect(() => {
    if (!selectedDate) return;
    selectedDayRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [selectedDate]);

  // Always at hand while any time is free: one tap to the earliest one. It
  // keeps its place while the times are read again, so nothing below jumps.
  const offerFirst = Boolean(firstAvailableDate);
  const showFirst = offerFirst || refreshing;

  return (
    <>
      <p className="mb-3 min-w-0 shrink-0 text-sm text-muted">
        {selectedName}
        {selectedName && bookingDuration ? ` · ${bookingDuration} min` : ""}
        {selectedName && staffName ? ` · ${staffName}` : ""}
      </p>

      <div className="w-full min-w-0 shrink-0">
        <div className="-mx-1 flex w-full min-w-0 snap-x snap-mandatory gap-2 overflow-x-auto pr-7 pb-1 pl-1 scroll-strip">
          {visibleDays.map((dateKey) => {
            const label = formatDayLabel(dateKey);
            const working =
              isWorkingDay(
                dateKey,
                employees,
                selectedStaffId,
                activeSelectedIds,
                closedDays,
              ) && !fullDays.includes(dateKey);
            const selected = selectedDate === dateKey;

            return (
              <button
                type="button"
                key={dateKey}
                ref={selected ? selectedDayRef : undefined}
                disabled={!working}
                onClick={() => onSelectDay(dateKey)}
                className={`snap-start w-[4.25rem] shrink-0 rounded-2xl border px-2 py-3 text-center transition ${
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

        <p className="mt-2 text-center text-xs text-muted">
          Prevucite za još dana · rezervacije do {lastDateLabel}
        </p>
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

      {/* Above the times and outside their keyed block, so it does not slide
          in again with every day. */}
      {showFirst ? (
        <div className="mt-5 shrink-0">
          <button
            type="button"
            disabled={!offerFirst}
            onClick={onFirstAvailable}
            className="rounded-full border border-accent-muted/40 px-3 py-1.5 text-xs font-medium text-accent-text transition hover:border-accent disabled:opacity-50"
          >
            Prvi slobodan termin ›
          </button>
        </div>
      ) : null}

      {selectedDate ? (
        <div
          key={selectedDate}
          className={`animate-view-in scroll-quiet min-h-0 flex-1 overflow-y-auto ${
            showFirst ? "mt-3" : "mt-5"
          }`}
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
            <div className="rounded-xl border border-accent-muted/20 bg-surface p-3 text-sm">
              <p>
                Trenutno nema slobodnih termina za ovaj dan i izabrane usluge.
              </p>
              {/* The way on from a full day: the first free time after it. */}
              {hasNextAvailable ? (
                <button
                  type="button"
                  onClick={onNextAvailable}
                  className="mt-3 rounded-full bg-accent px-4 py-2.5 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
                >
                  Prvi naredni slobodan termin ›
                </button>
              ) : (
                <p className="mt-2 text-muted">
                  Ni posle ovog dana nema slobodnih termina.
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {availableSlots.map((slot, index) => (
                <button
                  type="button"
                  key={slot}
                  disabled={refreshing}
                  onClick={() => onSelectSlot(slot)}
                  aria-label={
                    slot === suggestedSlot ? `${slot}, prvi slobodan` : undefined
                  }
                  className={`settle-in rounded-lg border px-3 py-3 text-sm transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-50 ${
                    slot === suggestedSlot
                      ? "border-accent bg-accent-muted/20 font-semibold"
                      : "border-accent-muted/30 bg-surface"
                  }`}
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
