"use client";

import type { ReactNode } from "react";
import { AnimatedView } from "@/components/AnimatedView";
import { OfferButton } from "@/components/OfferButton";

export type Direction = "forward" | "back";

type StepShellProps = {
  title?: string;
  beforeTitle?: ReactNode;
  onBack: () => void;
  /** Demo sites only: opens the "want a site like this?" offer. */
  onOpenOffer?: () => void;
  stepKey: string;
  direction: Direction;
  salonName: string;
  children: ReactNode;
};

export function StepShell({
  title,
  beforeTitle,
  onBack,
  onOpenOffer,
  stepKey,
  direction,
  salonName,
  children,
}: StepShellProps) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(circle_at_top_right,var(--glow)_0%,var(--background)_45%)] text-foreground">
      <main className="mx-auto flex h-full w-full max-w-lg flex-col px-6 pt-8 pb-4">
        <header className="mb-6 flex shrink-0 items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="shrink-0 rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text"
          >
            Nazad
          </button>
          <p className="min-w-0 flex-1 truncate px-2 text-center font-display text-sm tracking-[0.25em] text-accent-text">
            {salonName.trim() || "Demo"}
          </p>
          {onOpenOffer ? (
            <OfferButton onClick={onOpenOffer} variant="public" />
          ) : (
            // Same width as the back button, so the salon name stays centered.
            <span
              aria-hidden="true"
              className="invisible shrink-0 border px-3 py-1.5 text-sm"
            >
              Nazad
            </span>
          )}
        </header>

        <AnimatedView
          viewKey={stepKey}
          direction={direction}
          className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-visible"
        >
          {beforeTitle}
          {title ? (
            <h2 className="mb-4 shrink-0 text-2xl font-semibold">{title}</h2>
          ) : null}
          <div className="relative z-0 flex min-h-0 w-full min-w-0 flex-1 flex-col">
            {children}
          </div>
        </AnimatedView>
      </main>
    </div>
  );
}
