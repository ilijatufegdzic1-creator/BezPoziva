"use client";

import { AccentSwitch } from "@/components/AccentSwitch";
import type { BusinessHours } from "@/lib/booking";

type AdminHoursEditorProps = {
  hours: BusinessHours[];
  onChange: (
    day: number,
    key: "enabled" | "start" | "end",
    value: boolean | string,
  ) => void;
};

export function AdminHoursEditor({ hours, onChange }: AdminHoursEditorProps) {
  return (
    <div className="grid min-w-0 gap-3 md:grid-cols-2">
      {hours.map((item) => (
        <div key={item.day} className="min-w-0 rounded-xl border bg-surface border-accent-muted/20 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span>{item.label}</span>
            <AccentSwitch
              checked={item.enabled}
              label={`${item.label} radno`}
              onChange={(enabled) => onChange(item.day, "enabled", enabled)}
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="time"
              value={item.start}
              onChange={(event) => onChange(item.day, "start", event.target.value)}
              className="min-w-0 w-full rounded-lg border border-accent-muted/20 bg-background p-2"
            />
            <input
              type="time"
              value={item.end}
              onChange={(event) => onChange(item.day, "end", event.target.value)}
              className="min-w-0 w-full rounded-lg border border-accent-muted/20 bg-background p-2"
            />
          </div>
        </div>
      ))}
    </div>
  );
}
