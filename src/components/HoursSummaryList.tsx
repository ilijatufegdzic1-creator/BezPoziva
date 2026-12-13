import { summarizeBusinessHours, type BusinessHours } from "@/lib/booking";

type HoursSummaryListProps = {
  hours: BusinessHours[];
  className?: string;
  variant?: "default" | "compact";
};

export function HoursSummaryList({
  hours,
  className = "mt-3 space-y-2",
  variant = "default",
}: HoursSummaryListProps) {
  const compact = variant === "compact";
  return (
    <ul className={className}>
      {summarizeBusinessHours(hours).map((item) => (
        <li
          key={item.key}
          className={`flex items-center justify-between gap-3 text-muted ${
            compact ? "text-xs" : "text-sm lg:text-base"
          }`}
        >
          <span>{item.label}</span>
          <span className={item.enabled ? "text-foreground" : "text-muted"}>
            {item.value}
          </span>
        </li>
      ))}
    </ul>
  );
}
