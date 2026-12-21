import { displayPrice } from "@/lib/booking";

type ServicePriceProps = {
  current: string;
  original?: string | null;
  className?: string;
  originalClassName?: string;
};

export function ServicePrice({
  current,
  original,
  className,
  originalClassName = "text-muted",
}: ServicePriceProps) {
  if (!original) {
    return <span className={className}>{displayPrice(current)}</span>;
  }

  return (
    <span className={className}>
      <span className={`mr-1.5 line-through ${originalClassName}`}>
        {displayPrice(original)}
      </span>
      <span>{displayPrice(current)}</span>
    </span>
  );
}
