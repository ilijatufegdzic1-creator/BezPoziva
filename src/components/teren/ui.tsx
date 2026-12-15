import type { ReactNode } from "react";

/** Class names shared by the owner panel's forms and buttons. */
export const inputClass =
  "w-full rounded-xl border border-foreground/15 bg-white/70 px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/60 focus:border-accent disabled:opacity-60";

export const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60";

export const ghostButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full border border-foreground/20 px-4 py-2 text-sm font-medium text-foreground transition hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-60";

export const linkClass =
  "font-medium text-accent underline-offset-4 hover:underline";

export function PageHeader({
  title,
  lead,
  action,
}: {
  title: string;
  lead?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        {lead ? <p className="mt-1 text-sm text-muted">{lead}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-foreground/10 bg-white/55 p-4 sm:p-5 ${className}`}
    >
      {title || action ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title ? (
            <h2 className="font-display text-xl font-bold">{title}</h2>
          ) : (
            <span />
          )}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export type Tone = "good" | "warn" | "bad" | "plain";

const toneClass: Record<Tone, string> = {
  good: "border-success/40 bg-success/10 text-success",
  warn: "border-warning/50 bg-warning/15 text-foreground",
  bad: "border-danger/40 bg-danger/10 text-danger",
  plain: "border-foreground/15 bg-foreground/5 text-muted",
};

export function Badge({
  tone = "plain",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${toneClass[tone]}`}
    >
      {children}
    </span>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "plain",
  compact = false,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  /** For a value longer than a number, such as a date. */
  compact?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-foreground/10 bg-white/55 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </p>
      <p
        className={`mt-1 font-display font-bold tabular-nums ${
          compact ? "text-xl leading-9" : "text-3xl"
        } ${
          tone === "bad"
            ? "text-danger"
            : tone === "good"
              ? "text-success"
              : "text-foreground"
        }`}
      >
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-foreground">
      {label}
      {children}
      {hint ? <span className="text-xs font-normal text-muted">{hint}</span> : null}
    </label>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger"
    >
      {children}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-muted">{children}</p>;
}
