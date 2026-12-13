export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-12">
      <div className="grid gap-3" aria-hidden>
        <div className="h-9 w-32 animate-pulse rounded-xl bg-accent-muted/15" />
        <div className="h-4 w-48 animate-pulse rounded-xl bg-accent-muted/10" />
        <div className="mt-4 h-16 animate-pulse rounded-2xl bg-accent-muted/10" />
        <div className="h-16 animate-pulse rounded-2xl bg-accent-muted/10" />
      </div>
    </main>
  );
}
