"use client";

type AccentSwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
};

export function AccentSwitch({ checked, onChange, label }: AccentSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
        checked
          ? "border-accent bg-accent"
          : "border-accent-muted/60 bg-accent-tint"
      }`}
    >
      {/* The knob contrasts with its track in both states: on-accent when on,
          muted grey on a pale track when off. Text colour can equal the
          accent, so it is never used here. */}
      <span
        aria-hidden
        className={`absolute top-0.5 left-0.5 block h-5 w-5 rounded-full shadow-sm transition ${
          checked ? "translate-x-5 bg-on-accent" : "translate-x-0 bg-muted"
        }`}
      />
    </button>
  );
}
