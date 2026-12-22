"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/**
 * Starts the CSS animations inside it when it reaches the middle of the
 * screen, so nobody lands halfway through a story, and holds a loop while it
 * is out of sight. What the states mean is in site.css, under [data-play].
 * Until script runs the state is "idle": nothing moves and the picture is
 * complete.
 */
export function PlayOnView({
  loop = false,
  paused = false,
  scenes,
  className,
  style,
  children,
}: {
  /** Loops rest while out of sight; the rest play once, to the end. */
  loop?: boolean;
  paused?: boolean;
  /** How many scenes a loop has, for the keyframes that depend on it. */
  scenes?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "wait" | "run" | "hold">("idle");

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState("run");
          if (!loop) observer.disconnect();
        } else {
          setState((current) => (current === "run" || current === "hold" ? "hold" : "wait"));
        }
      },
      // A card waits until half of it shows, also in a row that is swiped.
      loop ? { rootMargin: "-30% 0px -30% 0px" } : { rootMargin: "-15% 0px -15% 0px", threshold: 0.5 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loop]);

  return (
    <div
      ref={box}
      data-play={paused && state === "run" ? "hold" : state}
      data-scenes={scenes}
      style={style}
      className={className}
    >
      {children}
    </div>
  );
}
