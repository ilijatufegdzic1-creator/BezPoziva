"use client";

import type { ServiceCategory } from "@/lib/booking";

export function CategorySelect({
  value,
  categories,
  onChange,
}: {
  value: string;
  categories: ServiceCategory[];
  onChange: (value: string) => void;
}) {
  const extra =
    value && !categories.some((item) => item.name === value) ? value : "";
  return (
    <label className="grid min-w-0 gap-1 sm:col-span-2">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3"
      >
        <option value="">Bez tipa</option>
        {extra ? <option value={extra}>{extra}</option> : null}
        {categories.map((item) => (
          <option key={item.id} value={item.name}>
            {item.name}
          </option>
        ))}
      </select>
      <span className="text-xs text-muted">tip (opciono)</span>
    </label>
  );
}
