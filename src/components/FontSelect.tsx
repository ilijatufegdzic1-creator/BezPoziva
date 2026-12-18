"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FontOption } from "@/lib/fonts";

type FontSelectProps = {
  label: string;
  value: string;
  options: FontOption[];
  onChange: (value: string) => void;
};

export function FontSelect({
  label,
  value,
  options,
  onChange,
}: FontSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const listId = useId();
  const selected = options.find((item) => item.id === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative grid gap-2 text-sm">
      <span id={labelId}>{label}</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelId}
        onClick={() => setOpen((current) => !current)}
        className="rounded-xl border border-accent-muted/30 bg-background p-3 text-left text-base"
        style={{ fontFamily: `var(${selected.cssVar})` }}
      >
        {selected.label}
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          className="menu-in absolute top-full z-20 mt-1 w-full overflow-hidden rounded-xl border border-accent-muted/30 bg-surface shadow-lg"
        >
          {options.map((item) => {
            const isSelected = item.id === selected.id;
            return (
              <li key={item.id} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(item.id);
                    setOpen(false);
                  }}
                  className={`block w-full p-3 text-left text-base transition hover:bg-accent-muted/20 ${
                    isSelected ? "bg-accent-muted/15 text-accent-text" : ""
                  }`}
                  style={{ fontFamily: `var(${item.cssVar})` }}
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
