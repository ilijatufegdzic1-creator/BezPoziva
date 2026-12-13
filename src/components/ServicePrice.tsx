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
    return <span className={className}>{current}</span>;
  }

  return (
    <span className={className}>
      <span className={`mr-1.5 line-through ${originalClassName}`}>{original}</span>
      <span>{current}</span>
    </span>
  );
}
