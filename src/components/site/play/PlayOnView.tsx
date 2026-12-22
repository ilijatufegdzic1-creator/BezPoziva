"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/** From one start of a small animation to the next, the rest on its last picture included. */
const ROUND_MS = 6000;
/** A longer animation still rests this much. */
const MIN_REST_MS = 1200;
const FADE_MS = 300;

/** The CSS animations inside an element; none when less motion is asked for. */
export const cssAnimations = (node: Element) =>
  node.getAnimations({ subtree: true }).filter((item) => item instanceof CSSAnimation);

/**
 * Plays a small animation again and again: to its end, a rest on the last
 * picture, a short fade and back to the first one. It rests only while it is
 * on screen, so nothing repeats unseen. Returns what stops it.
 */
const repeat = (node: HTMLElement) => {
  // The panel stays; what is on it fades, or only the parts that say so.
  const marked = [...node.querySelectorAll("[data-play-fade]")];
  const content =
    marked.length > 0 ? marked : [...(node.querySelector("[aria-hidden] > *")?.children ?? [])];
  let timer = 0;
  let restMs = MIN_REST_MS;
  let onScreen = false;
  let resting = false;
  let stopped = false;

  const rest = () => {
    window.clearTimeout(timer);
    if (resting && onScreen) timer = window.setTimeout(again, restMs);
  };
  const play = async () => {
    const animations = cssAnimations(node);
    if (animations.length === 0) return;
    const playMs = Math.max(
      ...animations.map((item) => Number(item.effect?.getComputedTiming().endTime)),
    );
    restMs = Math.max(MIN_REST_MS, ROUND_MS - playMs - FADE_MS);
    // Rejected when the animations are taken away; then there is no next play.
    const ended = await Promise.all(animations.map((item) => item.finished)).then(
      () => true,
      () => false,
    );
    if (!ended || stopped) return;
    resting = true;
    rest();
  };
  const again = async () => {
    resting = false;
    const out = content.map((item) =>
      item.animate({ opacity: 0 }, { duration: FADE_MS, fill: "forwards" }),
    );
    await Promise.allSettled(out.map((item) => item.finished));
    if (!stopped) {
      for (const item of cssAnimations(node)) {
        item.currentTime = 0;
        item.play();
      }
      for (const item of content) item.animate([{ opacity: 0, offset: 0 }], { duration: FADE_MS });
      void play();
    }
    for (const item of out) item.cancel();
  };

  const observer = new IntersectionObserver(
    ([entry]) => {
      onScreen = entry.isIntersecting;
      rest();
    },
    { threshold: 0.5 },
  );
  observer.observe(node);
  void play();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    observer.disconnect();
  };
};

/**
 * Starts the CSS animations inside it when it comes into view, a loop only in
 * the middle of the screen, so nobody lands halfway through a story, and holds
 * a loop while it is out of sight. What the states mean is in site.css, under [data-play].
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
  /** Loops hold while out of sight; the rest play to the end, then repeat. */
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
      // A card starts once half of it shows, also in a row that is swiped.
      loop ? { rootMargin: "-30% 0px -30% 0px" } : { threshold: 0.5 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loop]);

  useEffect(() => {
    if (loop || state !== "run" || !box.current) return;
    return repeat(box.current);
  }, [loop, state]);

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
