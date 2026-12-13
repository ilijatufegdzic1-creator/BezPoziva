export function AdminSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid gap-3" aria-hidden>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-14 animate-pulse rounded-xl border border-accent-muted/15 bg-accent-muted/10"
        />
      ))}
    </div>
  );
}
