"use client";

import { useEffect, useRef, useState } from "react";

export type WeekChartPoint = {
  label: string;
  value: number;
  caption: string;
  today?: boolean;
};

const FALLBACK_WIDTH = 560;
/** The bars of one chart start within this long, however many there are. */
const RISE_SPREAD_MS = 240;
const COMPACT_WIDTH = 480;
const MEDIUM_WIDTH = 640;

const formatAxis = (value: number, inThousands: boolean) =>
  new Intl.NumberFormat("sr-RS", { maximumFractionDigits: 0 }).format(
    inThousands ? value / 1000 : value,
  );

const sixTicks = (maxValue: number) => {
  const max = Math.max(1, maxValue);
  return [0, 1, 2, 3, 4, 5].map((index) => (index * max) / 5);
};

const xLabelIndexes = (count: number, slots: number) => {
  if (count <= 0) return new Set<number>();
  if (count === 1) return new Set([0]);
  const last = count - 1;
  const indexes = new Set<number>();
  for (let slot = 0; slot < slots; slot += 1) {
    indexes.add(Math.round((slot * last) / (slots - 1)));
  }
  return indexes;
};

const useMeasuredWidth = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
};

export function AdminWeekChart({
  title,
  points,
  sideValues = false,
  animateKey = "",
}: {
  title: string;
  points: WeekChartPoint[];
  sideValues?: boolean;
  /** Names the data shown; when it changes the bars rise again. */
  animateKey?: string;
}) {
  const [frameRef, measured] = useMeasuredWidth();
  const width = measured || FALLBACK_WIDTH;
  const compact = width < COMPACT_WIDTH;
  const height = compact ? 230 : width < MEDIUM_WIDTH ? 300 : 360;
  const padTop = sideValues ? 12 : compact ? 22 : 28;
  const padBottom = compact ? 34 : sideValues ? 56 : 44;
  const padSide = sideValues ? (compact ? 32 : 48) : compact ? 8 : 28;
  const innerWidth = width - padSide * 2;
  const innerHeight = height - padTop - padBottom;
  const gap = sideValues ? (compact ? 1 : 2) : compact ? 6 : 10;
  const tickFont = compact ? 12 : sideValues ? 16 : 14;
  const captionFont = compact ? 12 : 16;
  const xFont = compact ? 13 : sideValues ? 20 : 18;
  const barWidth =
    points.length === 0
      ? innerWidth
      : (innerWidth - gap * Math.max(0, points.length - 1)) / points.length;
  const dataMax = Math.max(1, ...points.map((point) => point.value));
  const ticks = sideValues ? sixTicks(dataMax) : [];
  const axisMax = ticks[ticks.length - 1] ?? dataMax;
  const inThousands = sideValues && dataMax >= 1000;
  const labeled = sideValues
    ? xLabelIndexes(points.length, compact ? 5 : 7)
    : null;

  return (
    <figure className="rounded-2xl border border-accent-muted/20 bg-surface px-1 pb-1 pt-2 sm:px-2 sm:pb-2 sm:pt-3">
      <h2 className="px-2 text-base font-semibold sm:text-lg">{title}</h2>
      <div ref={frameRef} className="mt-1">
        <svg
          role="img"
          aria-label={title}
          viewBox={`0 0 ${width} ${height}`}
          overflow="visible"
          className="block h-auto w-full overflow-visible text-muted"
        >
          {ticks.map((tick) => {
            const y = padTop + innerHeight * (1 - tick / axisMax);
            return (
              <g key={tick} className="chart-fade">
                <line
                  x1={padSide}
                  x2={width - padSide}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.2"
                />
                <text
                  x={padSide - (compact ? 5 : 8)}
                  y={y + tickFont / 3}
                  textAnchor="end"
                  fill="currentColor"
                  fontSize={tickFont}
                  fontWeight="600"
                >
                  {formatAxis(tick, inThousands)}
                </text>
              </g>
            );
          })}
          <g key={animateKey}>
            {points.map((point, index) => {
              const delay = Math.round((index / points.length) * RISE_SPREAD_MS);
              const barHeight = (point.value / axisMax) * innerHeight;
              const x = padSide + index * (barWidth + gap);
              const y = padTop + innerHeight - barHeight;
              const captionY =
                barHeight > captionFont * 1.8
                  ? y - (compact ? 6 : 10)
                  : padTop + innerHeight - captionFont - 2;
              const showX = !labeled || labeled.has(index);
              const fill = point.today && showX ? "var(--foreground)" : "currentColor";
              return (
                <g key={`${point.label}-${index}`}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={Math.max(barHeight, point.value > 0 ? 4 : 0)}
                    rx={sideValues ? 2 : compact ? 4 : 6}
                    fill="var(--accent)"
                    opacity={point.value > 0 ? 0.95 : 0.2}
                    className="chart-bar"
                    style={{ animationDelay: `${delay}ms` }}
                  />
                  {sideValues ? null : (
                    <text
                      x={x + barWidth / 2}
                      y={Math.max(captionFont + 4, captionY)}
                      textAnchor="middle"
                      fill={point.today ? "var(--foreground)" : "currentColor"}
                      fontSize={captionFont}
                      fontWeight="600"
                      className="chart-fade"
                      style={{ animationDelay: `${delay + 200}ms` }}
                    >
                      {point.caption}
                    </text>
                  )}
                  {showX ? (
                    <text
                      x={x + barWidth / 2}
                      y={height - (compact ? 10 : 14)}
                      textAnchor="middle"
                      fill={fill}
                      fontSize={xFont}
                      fontWeight={point.today ? "600" : "400"}
                    >
                      {point.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </figure>
  );
}
