"use client";

import { Dialog } from "@/components/Dialog";
import { StatsDayCalendar } from "@/components/StatsDayCalendar";

export function StatsDayPickerDialog({
  title = "Izaberi dan",
  selectedDay,
  earliestDate,
  onSelect,
  onClose,
}: {
  title?: string;
  selectedDay: string | null;
  earliestDate?: string;
  onSelect: (dateKey: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      onClose={onClose}
      labelledBy="stats-day-picker-title"
      closeOnBackdropClick
      className="animate-modal-panel w-full max-w-md rounded-3xl border border-accent-muted/30 bg-surface p-6 text-foreground shadow-2xl"
    >
      <h3 id="stats-day-picker-title" className="text-xl font-semibold">
        {title}
      </h3>
      <StatsDayCalendar
        selectedDay={selectedDay}
        earliestDate={earliestDate}
        onSelect={onSelect}
      />
      <button
        type="button"
        onClick={onClose}
        className="mt-4 w-full rounded-full border border-accent-muted/30 px-4 py-3 text-sm transition hover:border-accent"
      >
        Odustani
      </button>
    </Dialog>
  );
}
