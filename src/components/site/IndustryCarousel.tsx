"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { IndustryIcon } from "@/components/site/IndustryIcon";
import type { MarketingIndustryId } from "@/lib/marketing";

type Industry = {
  readonly id: MarketingIndustryId;
  readonly title: string;
  readonly body: string;
};

const AUTOPLAY_MS = 3500;
const SLIDE_MS = 500;
const SWIPE_PX = 40;

const SM_QUERY = "(min-width: 40rem)";
const LG_QUERY = "(min-width: 64rem)";

const subscribePerView = (onChange: () => void) => {
  const queries = [SM_QUERY, LG_QUERY].map((query) => window.matchMedia(query));
  for (const query of queries) query.addEventListener("change", onChange);
  return () => {
    for (const query of queries) query.removeEventListener("change", onChange);
  };
};

const readPerView = () =>
  window.matchMedia(LG_QUERY).matches
    ? 3
    : window.matchMedia(SM_QUERY).matches
      ? 2
      : 1;

const Arrow = ({ flip }: { flip?: boolean }) => (
  <svg
    viewBox="0 0 24 24"
    className={`h-5 w-5 ${flip ? "rotate-180" : ""}`}
    fill="none"
    aria-hidden
  >
    <path
      d="M15 5 8 12l7 7"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export function IndustryCarousel({ items }: { items: readonly Industry[] }) {
  const count = items.length;
  const [index, setIndex] = useState(count);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const moving = useRef(false);
  const touchX = useRef<number | null>(null);
  const perView = useSyncExternalStore(subscribePerView, readPerView, () => 3);

  const step = useCallback((delta: number) => {
    if (moving.current) return;
    moving.current = true;
    setAnimate(true);
    setIndex((current) => current + delta);
  }, []);

  useEffect(() => {
    if (!animate) return;
    const timer = window.setTimeout(() => {
      moving.current = false;
      if (index >= count * 2 || index < count) {
        setAnimate(false);
        setIndex(index >= count * 2 ? index - count : index + count);
      }
    }, SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [index, animate, count]);

  useEffect(() => {
    if (animate) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setAnimate(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [animate]);

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => step(1), AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused, count, step]);

  const loop = [...items, ...items, ...items];

  return (
    <div
      className="mt-12 md:mt-16"
      role="region"
      aria-roledescription="carousel"
      aria-label="Delatnosti"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(event) => {
        setPaused(true);
        touchX.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        const start = touchX.current;
        const end = event.changedTouches[0]?.clientX;
        touchX.current = null;
        setPaused(false);
        if (start == null || end == null) return;
        const delta = end - start;
        if (Math.abs(delta) >= SWIPE_PX) step(delta < 0 ? 1 : -1);
      }}
    >
      <div className="-mx-3 overflow-hidden py-1">
        <ul
          className={`flex items-stretch [--card:82%] sm:[--card:50%] lg:[--card:33.333%] ${
            animate ? "transition-transform duration-500 ease-out" : ""
          }`}
          style={{ transform: `translateX(calc(${-index} * var(--card)))` }}
        >
          {loop.map((item, position) => {
            const visible = position >= index && position < index + perView;
            const peek = perView === 1 && position === index + 1;
            return (
              <li
                key={`${item.id}-${position}`}
                className="shrink-0 basis-[var(--card)] px-3"
                aria-hidden={position < count || position >= count * 2}
              >
                <div
                  className={`h-full rounded-3xl border border-accent-muted/25 bg-surface p-6 text-background ${
                    animate ? "transition-[opacity,transform] duration-500 ease-out" : ""
                  } ${
                    visible
                      ? "scale-100 opacity-100"
                      : peek
                        ? "scale-95 opacity-40"
                        : "scale-95 opacity-0"
                  }`}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent">
                    <IndustryIcon id={item.id} />
                  </span>
                  <h3 className="mt-5 text-lg font-medium">{item.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-background/70">
                    {item.body}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Prethodna delatnost"
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-accent text-accent transition hover:bg-accent hover:text-on-accent"
        >
          <Arrow />
        </button>
        <button
          type="button"
          onClick={() => step(1)}
          aria-label="Sledeća delatnost"
          className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-accent text-accent transition hover:bg-accent hover:text-on-accent"
        >
          <Arrow flip />
        </button>
      </div>
    </div>
  );
}
