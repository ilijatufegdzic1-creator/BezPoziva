"use client";

const STAR_PATH =
  "M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9L12 2.5z";

const SIZES = { sm: "size-4", lg: "size-10" } as const;

function Star({ fill, className }: { fill: number; className: string }) {
  // `fill` from 0 to 1: how much of the star is coloured, for an average.
  const percent = `${Math.round(Math.min(1, Math.max(0, fill)) * 100)}%`;
  return (
    <span className={`relative inline-block ${className}`} aria-hidden>
      <svg viewBox="0 0 24 24" className="absolute inset-0 size-full text-accent-muted/50">
        <path d={STAR_PATH} fill="currentColor" />
      </svg>
      <span className="absolute inset-0 overflow-hidden" style={{ width: percent }}>
        <svg
          viewBox="0 0 24 24"
          className={`${className} max-w-none text-accent-text`}
        >
          <path d={STAR_PATH} fill="currentColor" />
        </svg>
      </span>
    </span>
  );
}

/**
 * Five stars. With `onChange` each is a button the client taps to rate;
 * without it they only show a rating, which may be a fraction (an average).
 */
export function RatingStars({
  value,
  size = "sm",
  onChange,
}: {
  value: number;
  size?: keyof typeof SIZES;
  onChange?: (value: number) => void;
}) {
  const stars = [1, 2, 3, 4, 5];
  if (!onChange) {
    return (
      <span
        role="img"
        aria-label={`Ocena ${value.toFixed(1).replace(".", ",")} od 5`}
        className="inline-flex gap-0.5 align-middle"
      >
        {stars.map((star) => (
          <Star key={star} fill={value - (star - 1)} className={SIZES[size]} />
        ))}
      </span>
    );
  }
  return (
    <div role="radiogroup" aria-label="Ocena" className="flex gap-1">
      {stars.map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} od 5`}
          onClick={() => onChange(star)}
          className="rounded-lg p-1 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Star fill={star <= value ? 1 : 0} className={SIZES[size]} />
        </button>
      ))}
    </div>
  );
}
