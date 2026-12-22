"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { FIRST_AVAILABLE_ID } from "@/lib/booking";

type StaffOption = {
  id: string;
  name: string;
  photoUrl?: string | null;
};

/**
 * The person's photo, or their initial; a clock for "whoever is free first".
 * Decorative: the name stands right beside it.
 */
function Face({ option }: { option: StaffOption }) {
  const frame =
    "relative grid size-7 shrink-0 place-items-center overflow-hidden rounded-full border border-accent-muted/40 bg-background text-xs font-semibold text-accent-text";
  if (option.photoUrl) {
    return (
      <span aria-hidden className={frame}>
        <Image
          src={option.photoUrl}
          alt=""
          fill
          sizes="28px"
          className="object-cover object-top"
        />
      </span>
    );
  }
  return (
    <span aria-hidden className={frame}>
      {option.id === FIRST_AVAILABLE_ID ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-3.5"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      ) : (
        option.name.trim().charAt(0).toUpperCase()
      )}
    </span>
  );
}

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
  // Faces only where the salon has photos; a column of bare initials would
  // add nothing to a list of names.
  const withFaces = options.some((item) => item.photoUrl);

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
        <span className="flex min-w-0 items-center gap-2.5">
          {withFaces && selected ? <Face option={selected} /> : null}
          <span className="min-w-0 truncate">{selected?.name ?? ""}</span>
        </span>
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
            className="scroll-quiet max-h-72 overflow-y-auto rounded-xl border border-accent-muted/30 bg-surface py-1 shadow-lg"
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
                    className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-base transition hover:bg-accent-muted/20 ${
                      isSelected ? "bg-accent-muted/15 text-accent-text" : ""
                    }`}
                  >
                    {withFaces ? <Face option={item} /> : null}
                    <span className="min-w-0 truncate">{item.name}</span>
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
