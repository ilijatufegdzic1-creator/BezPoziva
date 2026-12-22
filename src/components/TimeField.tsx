"use client";

const HOURS = Array.from({ length: 24 }, (_, hour) =>
  String(hour).padStart(2, "0"),
);
const MINUTES = Array.from({ length: 12 }, (_, step) =>
  String(step * 5).padStart(2, "0"),
);

const SELECT =
  "cursor-pointer appearance-none bg-transparent px-0.5 py-1.5 text-center tabular-nums text-foreground outline-none [text-align-last:center]";

type TimeFieldProps = {
  /** "HH:MM"; anything else shows as empty until an hour is picked. */
  value: string;
  onChange: (value: string) => void;
  /** What the time is for, read out before "sat" and "minut". */
  label: string;
  /** Goes on the hour, so a <label htmlFor> reaches the field. */
  id?: string;
  className?: string;
};

/**
 * A time of day, always on the 24-hour clock. The browser's own time field
 * follows the device's language, so a phone set to English showed
 * "09:00 AM"; two lists read the same everywhere. Minutes go by five, as
 * appointments do; a time saved off that step keeps its own minute.
 */
export function TimeField({
  value,
  onChange,
  label,
  id,
  className = "",
}: TimeFieldProps) {
  const valid = /^\d{2}:\d{2}$/.test(value);
  const hour = valid ? value.slice(0, 2) : "";
  const minute = valid ? value.slice(3, 5) : "";
  const minutes = minute && !MINUTES.includes(minute)
    ? [...MINUTES, minute].sort()
    : MINUTES;

  return (
    <span
      className={`inline-flex items-center justify-center rounded-lg border border-accent-muted/30 bg-background px-1 text-sm focus-within:border-accent ${className}`}
    >
      <select
        id={id}
        aria-label={`${label}, sat`}
        value={hour}
        onChange={(event) => onChange(`${event.target.value}:${minute || "00"}`)}
        className={SELECT}
      >
        {hour ? null : <option value="">--</option>}
        {HOURS.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
      <span aria-hidden className="text-muted">
        :
      </span>
      <select
        aria-label={`${label}, minut`}
        value={minute}
        onChange={(event) => onChange(`${hour || "00"}:${event.target.value}`)}
        className={SELECT}
      >
        {minute ? null : <option value="">--</option>}
        {minutes.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </span>
  );
}
