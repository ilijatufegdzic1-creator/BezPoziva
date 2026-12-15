import type { ReactNode } from "react";
import { Wave } from "@/components/site/Wave";

type Tone = "cream" | "plum" | "glow";

const TONES: Record<Tone, string> = {
  cream: "",
  plum: "site-tone-plum site-on-dark text-background",
  glow: "site-tone-glow",
};

export const SITE_CONTAINER = "mx-auto w-full max-w-6xl px-5 sm:px-6 lg:px-8";

/**
 * A full-width band of the page with the shared container and vertical rhythm.
 * A coloured band gets a wavy edge where it meets the cream page.
 */
export function Section({
  id,
  tone = "cream",
  className,
  children,
}: {
  id?: string;
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`scroll-mt-20 ${TONES[tone]}`}>
      {tone === "cream" ? null : <Wave />}
      <div className={tone === "cream" ? undefined : "site-band"}>
        <div className={`${SITE_CONTAINER} py-16 md:py-24 lg:py-28 ${className ?? ""}`}>
          {children}
        </div>
      </div>
      {tone === "cream" ? null : <Wave flip />}
    </section>
  );
}

/** Eyebrow, statement and an optional lead; the same on every section. */
export function SectionHeading({
  eyebrow,
  title,
  lead,
  align = "left",
  onDark = false,
  id,
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: "left" | "center";
  onDark?: boolean;
  id?: string;
}) {
  return (
    <div
      className={`site-rise max-w-2xl ${align === "center" ? "mx-auto text-center" : ""}`}
    >
      {eyebrow ? (
        <p className={`site-eyebrow ${onDark ? "text-accent-muted" : "text-muted"}`}>
          {eyebrow}
        </p>
      ) : null}
      <h2 id={id} className={`site-h2 ${eyebrow ? "mt-3" : ""}`}>
        {title}
      </h2>
      {lead ? (
        <p className={`site-lead mt-4 ${onDark ? "text-background/80" : "text-foreground/85"}`}>
          {lead}
        </p>
      ) : null}
    </div>
  );
}
