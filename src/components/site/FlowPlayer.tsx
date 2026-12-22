"use client";

import { useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { scene } from "@/components/site/flow";
import { PlayOnView, cssAnimations } from "@/components/site/play/PlayOnView";

/**
 * The frame of a looping explainer: the animated picture, its pause button and
 * the numbered steps that light up scene by scene, three or four of them. A
 * step is also a button that shows its scene again. The motion itself is CSS;
 * this component exists for the buttons.
 */
export function FlowPlayer({
  label,
  steps,
  className,
  buttonClassName = "left-1 top-[4.5rem]",
  children,
}: {
  /** What the picture shows, for people who do not see it. */
  label: string;
  steps: readonly string[];
  className?: string;
  /** Where the pause button sits over the picture. */
  buttonClassName?: string;
  children: ReactNode;
}) {
  const [paused, setPaused] = useState(false);

  /** Every part shares one clock, so a scene is the same moment for all of them. */
  const showStep = (event: MouseEvent, index: number) => {
    const player = event.currentTarget.closest("[data-play]");
    if (!player) return;
    for (const item of cssAnimations(player)) {
      const loop = Number(item.effect?.getComputedTiming().duration);
      if (loop > 0) item.currentTime = (loop / steps.length) * index;
    }
    setPaused(false);
  };

  return (
    <PlayOnView
      loop
      paused={paused}
      scenes={steps.length}
      style={{ "--flow-scenes": steps.length } as CSSProperties}
      className={`site-flow ${className ?? ""}`}
    >
      <div className="relative">
        <div role="img" aria-label={label} className="relative">
          {children}
        </div>

        <button
          type="button"
          aria-pressed={paused}
          aria-label={paused ? "Pusti animaciju" : "Pauziraj animaciju"}
          onClick={() => setPaused((value) => !value)}
          className={`site-focus absolute flex h-11 w-11 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-foreground/[0.08] hover:text-foreground motion-reduce:hidden ${buttonClassName}`}
        >
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden="true">
            {paused ? (
              <path d="M6.5 4.3v11.4c0 .6.7 1 1.2.6l8.4-5.7a.75.75 0 0 0 0-1.2L7.7 3.7c-.5-.4-1.2 0-1.2.6Z" />
            ) : (
              <path d="M6 4h2.5a.5.5 0 0 1 .5.5v11a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5v-11A.5.5 0 0 1 6 4Zm5.5 0H14a.5.5 0 0 1 .5.5v11a.5.5 0 0 1-.5.5h-2.5a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5Z" />
            )}
          </svg>
        </button>
      </div>

      <ol className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-base leading-snug">
        {steps.map((step, index) => (
          <li key={step}>
            <button
              type="button"
              aria-label={`Prikaži korak ${index + 1}: ${step}`}
              onClick={(event) => showStep(event, index)}
              className="site-focus group flex min-h-11 w-full items-center gap-2.5 rounded-xl text-left motion-reduce:pointer-events-none"
            >
              <span
                style={scene(index)}
                className="site-flow-step flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground/12 text-sm font-semibold ring-foreground/30 ring-offset-2 ring-offset-transparent transition-shadow group-hover:ring-2"
              >
                {index + 1}
              </span>
              <span className="underline-offset-4 group-hover:underline">{step}</span>
            </button>
          </li>
        ))}
      </ol>
    </PlayOnView>
  );
}
