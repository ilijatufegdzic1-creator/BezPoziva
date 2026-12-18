"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function ButtonSpinner() {
  return (
    <span
      className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden
    />
  );
}

/** A tick that draws itself: the action went through. */
export function ButtonCheck() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className="inline-block size-4 shrink-0"
    >
      <path
        className="draw-stroke"
        pathLength={1}
        d="M3 8.5 6.5 12 13 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type BusyButtonProps = {
  onClick?: () => void | boolean | Promise<void | boolean>;
  busy?: boolean;
  className: string;
  children: ReactNode;
  disabled?: boolean;
  markSaved?: boolean;
  type?: "button" | "submit";
};

export function BusyButton({
  onClick,
  busy,
  className,
  children,
  disabled = false,
  markSaved = false,
  type = "button",
}: BusyButtonProps) {
  const [phase, setPhase] = useState<"idle" | "busy" | "saved">("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controlled = busy !== undefined;
  const showBusy = controlled ? busy : phase === "busy";
  const showSaved = !showBusy && phase === "saved";

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = () => {
    if (!onClick || showBusy || disabled) return;
    if (controlled) {
      void onClick();
      return;
    }
    setPhase("busy");
    void Promise.resolve(onClick())
      .then((result) => {
        if (result === false || !markSaved) {
          setPhase("idle");
          return;
        }
        setPhase("saved");
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setPhase("idle"), 1200);
      })
      .catch(() => {
        setPhase("idle");
      });
  };

  return (
    <button
      type={type}
      onClick={handleClick}
      disabled={disabled || showBusy}
      aria-busy={showBusy}
      className={`${className}${showSaved ? " btn-saved" : ""} inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed`}
    >
      <span className="inline-grid place-items-center">
        {/* The label keeps its place, so the button does not change size. */}
        <span
          className={
            showBusy || showSaved
              ? "invisible col-start-1 row-start-1"
              : "col-start-1 row-start-1"
          }
        >
          {children}
        </span>
        {showBusy ? (
          <span className="col-start-1 row-start-1">
            <ButtonSpinner />
          </span>
        ) : null}
        {showSaved ? (
          <span className="col-start-1 row-start-1 inline-flex">
            <ButtonCheck />
            <span className="sr-only">Sačuvano</span>
          </span>
        ) : null}
      </span>
    </button>
  );
}
