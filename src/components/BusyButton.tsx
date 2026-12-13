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
        <span className={showBusy ? "invisible col-start-1 row-start-1" : "col-start-1 row-start-1"}>
          {children}
        </span>
        {showBusy ? (
          <span className="col-start-1 row-start-1">
            <ButtonSpinner />
          </span>
        ) : null}
      </span>
    </button>
  );
}
