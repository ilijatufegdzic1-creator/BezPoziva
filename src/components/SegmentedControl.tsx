/**
 * A choice between a few views of the same thing. The marker slides to the
 * picked option, so the eye follows the change instead of two pills swapping
 * colour.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className = "",
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  const index = Math.max(
    0,
    options.findIndex((option) => option.id === value),
  );
  return (
    <div
      role="group"
      aria-label={label}
      className={`relative inline-grid rounded-full border border-accent-muted/30 bg-surface p-1 text-sm ${className}`}
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
      }}
    >
      {/* One column wide: the box minus its padding, split evenly. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-1 left-1 rounded-full border border-accent bg-accent-muted/20 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={`relative rounded-full px-4 py-1.5 transition-colors ${
              active ? "text-foreground" : "text-muted hover:text-accent-text"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
