import Link from "next/link";

/** A page that leads nowhere, with the way to one that does. */
export function DeadEnd({
  brand = "",
  title,
  message,
  homeLabel,
  phone = "",
}: {
  brand?: string;
  title: string;
  message: string;
  homeLabel: string;
  phone?: string;
}) {
  const number = phone.trim();
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-1 flex-col items-center justify-center px-6 py-16 text-center text-foreground">
      {brand ? (
        <p className="mb-4 font-display text-sm tracking-[0.25em] text-accent-text">
          {brand}
        </p>
      ) : null}
      <h1 className="font-display text-2xl font-semibold">{title}</h1>
      <p className="mt-3 max-w-sm text-sm text-muted">{message}</p>
      <div className="mt-8 grid w-full max-w-xs gap-3">
        <Link
          href="/"
          className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
        >
          {homeLabel}
        </Link>
        {number ? (
          <a
            href={`tel:${number.replace(/[^\d+]/g, "")}`}
            className="rounded-full border border-accent-muted/30 px-6 py-3 text-sm transition hover:border-accent"
          >
            Pozovi {number}
          </a>
        ) : null}
      </div>
    </main>
  );
}
