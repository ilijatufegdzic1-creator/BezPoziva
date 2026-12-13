import type { CSSProperties } from "react";

/**
 * One colour per employee, by position in the salon's employee list. The
 * first is the salon's own accent, so a one-person salon looks as before.
 * The rest are mid-tone hues that read on both dark and light themes.
 */
const STAFF_HUES = [
  "var(--accent)",
  "#4fb3a5",
  "#d9798f",
  "#6f9fd8",
  "#a58bd6",
  "#8fb565",
  "#e0915a",
];

export const staffColor = (index: number) =>
  index < 0 ? "var(--muted)" : STAFF_HUES[index % STAFF_HUES.length];

export type StaffColorFor = (employeeId: string | null) => string;

export const staffColorResolver = (
  employees: Array<{ id: string }>,
): StaffColorFor => {
  const indexById = new Map(employees.map((item, index) => [item.id, index]));
  return (employeeId) =>
    staffColor(employeeId ? (indexById.get(employeeId) ?? -1) : -1);
};

/** Card colours for an appointment, tinted with its employee's colour. */
export const appointmentTint = (color: string, done: boolean): CSSProperties =>
  done
    ? {
        backgroundColor: "var(--surface)",
        borderColor: "color-mix(in srgb, var(--accent-muted) 28%, transparent)",
        borderLeftColor: `color-mix(in srgb, ${color} 45%, transparent)`,
      }
    : {
        backgroundColor: `color-mix(in srgb, ${color} 15%, var(--surface))`,
        borderColor: `color-mix(in srgb, ${color} 30%, transparent)`,
        borderLeftColor: color,
      };
