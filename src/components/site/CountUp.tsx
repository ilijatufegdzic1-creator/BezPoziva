"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useInView, usePrefersReducedMotion } from "@/components/site/useInView";

const DURATION_MS = 900;

const subscribeNoop = () => () => {};

export function CountUp({ value }: { value: string }) {
  const match = value.match(/^(\d+)(.*)$/);
  const target = match ? Number(match[1]) : 0;
  const suffix = match ? match[2] : value;
  const [ref, inView] = useInView<HTMLSpanElement>(0.4);
  const reduced = usePrefersReducedMotion();
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const [shown, setShown] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    if (!inView || reduced) return;
    const from = currentRef.current;
    if (from === target) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / DURATION_MS);
      const eased = 1 - (1 - progress) ** 3;
      const next = Math.round(from + (target - from) * eased);
      currentRef.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduced, target]);

  const display = !match || !hydrated || reduced ? target : shown;

  return (
    <span ref={ref}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">
        {match ? display : null}
        {suffix}
      </span>
    </span>
  );
}
