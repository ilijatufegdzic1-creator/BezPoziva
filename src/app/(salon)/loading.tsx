export default function Loading() {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-3xl flex-col justify-end px-6 py-10">
      <div className="grid gap-3" aria-hidden>
        <div className="h-10 w-2/3 animate-pulse rounded-xl bg-accent-muted/15" />
        <div className="h-4 w-1/2 animate-pulse rounded-xl bg-accent-muted/10" />
        <div className="mt-6 h-12 w-40 animate-pulse rounded-full bg-accent-muted/20" />
      </div>
    </main>
  );
}
