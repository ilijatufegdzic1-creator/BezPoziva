import type { CSSProperties, ReactNode } from "react";

const PlaneIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
    <path
      d="M20.5 4.5 3.8 11.2c-.7.3-.7 1.2 0 1.5l4.2 1.5 1.6 4.6c.2.7 1.1.8 1.5.2l2.2-2.9 4 3c.6.4 1.4.1 1.5-.6L21.6 5.5c.1-.8-.5-1.3-1.1-1Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="m8 14.2 9-6.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const MailIcon = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="m4.5 7.5 7.5 5.5 7.5-5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * A message as the owner or the client receives it, drawn in HTML so it stays
 * sharp and light. The wording follows what the app really sends
 * (lib/notify.ts, lib/daily-review.ts).
 */
export function MessageCard({
  channel,
  when = "sada",
  title,
  rows,
  footer,
  className,
  style,
}: {
  channel: "telegram" | "email";
  when?: string;
  title: string;
  rows?: readonly (readonly [string, string])[];
  footer?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      style={style}
      className={`site-panel w-full p-4 text-left text-foreground ${className ?? ""}`}
    >
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-background">
          {channel === "telegram" ? <PlaneIcon /> : <MailIcon />}
        </span>
        <span className="font-semibold text-foreground">
          {channel === "telegram" ? "Telegram" : "Email"}
        </span>
        <span className="ml-auto">{when}</span>
      </div>
      <p className="mt-3 text-[0.9375rem] font-semibold leading-snug">{title}</p>
      {rows ? (
        <dl className="mt-2 space-y-0.5 text-[0.9375rem] leading-snug">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-1.5">
              <dt className="font-semibold">{label}:</dt>
              <dd className="min-w-0 text-foreground/85">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {footer ? (
        <p className="mt-2 text-[0.9375rem] leading-snug text-foreground/85">{footer}</p>
      ) : null}
    </div>
  );
}
