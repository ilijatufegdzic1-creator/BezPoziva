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
          : "border-accent-muted/30 bg-background"
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 left-0.5 block h-5 w-5 rounded-full bg-foreground shadow-sm transition-transform ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}
