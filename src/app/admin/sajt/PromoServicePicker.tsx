"use client";

import { useEffect, useId, useRef, useState } from "react";
import { type Service } from "@/lib/booking";

export function PromoServicePicker({
  services,
  value,
  onChange,
}: {
  services: Service[];
  value: string;
  onChange: (serviceId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const listId = useId();
  const selected = services.find((item) => item.id === value);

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
    <div ref={rootRef} className="relative grid min-w-0 flex-1 gap-1 text-sm">
      <span id={labelId} className="text-muted">
        Usluga
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelId}
        onClick={() => setOpen((current) => !current)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-background p-3 text-left transition ${
          open
            ? "border-accent"
            : "border-accent-muted/30 hover:border-accent-muted/60"
        }`}
      >
        <span className={selected ? "text-foreground" : "text-muted"}>
          {selected ? selected.name : "Izaberite uslugu"}
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden
          className={`h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`}
        >
          <path
            d="M5 7.5 10 12.5 15 7.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-labelledby={labelId}
          className="menu-in absolute top-full z-30 mt-1 max-h-56 w-full overflow-y-auto overscroll-contain rounded-xl border border-accent-muted/30 bg-surface py-1 shadow-lg"
        >
          {services.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-muted">
              Nema dostupnih usluga
            </li>
          ) : (
            services.map((item) => {
              const isSelected = item.id === value;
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
                    className={`flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition hover:bg-accent-muted/20 ${
                      isSelected ? "bg-accent-muted/15 text-accent-text" : ""
                    }`}
                  >
                    <span className="min-w-0 font-medium">{item.name}</span>
                    <span className="shrink-0 text-xs text-muted">
                      {item.price}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
