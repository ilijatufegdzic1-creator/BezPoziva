"use client";

import { useEffect, useId, useRef, useState } from "react";

type StaffOption = {
  id: string;
  name: string;
};

type StaffSelectProps = {
  label?: string;
  value: string;
  options: StaffOption[];
  onChange: (id: string) => void;
};

export function StaffSelect({
  label = "Zaposleni",
  value,
  options,
  onChange,
}: StaffSelectProps) {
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
    <div ref={rootRef} className="relative z-30 w-full min-w-0 shrink-0">
      <span id={labelId} className="mb-2 block text-sm text-muted">
        {label}
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelId}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-accent-muted/30 bg-background px-3 py-3 text-left text-base text-foreground"
      >
        <span className="min-w-0 truncate">{selected?.name ?? ""}</span>
        <svg
          viewBox="0 0 12 12"
          className={`h-3 w-3 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`}
          aria-hidden
        >
          <path
            d="M2.5 4.5 6 8l3.5-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open ? (
        <div className="menu-in absolute inset-x-0 top-full z-40 mt-1 bg-background">
          <ul
            id={listId}
            role="listbox"
            aria-labelledby={labelId}
            className="scroll-quiet max-h-60 overflow-y-auto rounded-xl border border-accent-muted/30 bg-surface py-1 shadow-lg"
          >
            {options.map((item) => {
              const isSelected = item.id === selected?.id;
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
                    className={`block w-full px-3 py-2.5 text-left text-base transition hover:bg-accent-muted/20 ${
                      isSelected ? "bg-accent-muted/15 text-accent-text" : ""
                    }`}
                  >
                    {item.name}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
