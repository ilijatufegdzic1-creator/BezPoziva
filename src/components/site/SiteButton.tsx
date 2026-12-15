import type { ReactNode } from "react";
import { ArrowIcon } from "@/components/site/ArrowIcon";
import { SiteLink } from "@/components/site/SiteLink";

type Variant = "primary" | "secondary" | "onDark";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "site-btn bg-accent text-on-accent hover:bg-accent-hover",
  secondary:
    "border-2 border-foreground/25 text-foreground hover:border-foreground/70 hover:bg-foreground/[0.04]",
  onDark:
    "border-2 border-background/35 text-background hover:border-background/80 hover:bg-background/[0.06]",
};

const SIZES: Record<Size, string> = {
  sm: "min-h-11 px-5 text-base",
  md: "min-h-12 px-6 text-[1.0625rem]",
  lg: "min-h-14 px-8 text-lg",
};

/**
 * The one button of the marketing site. `href` is a site path, "#id" or a full
 * URL. `event` (with `where`) reports the click to analytics.
 */
export function SiteButton({
  href,
  children,
  variant = "primary",
  size = "md",
  arrow = false,
  className,
  onClick,
  event,
  where,
}: {
  href: string;
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  arrow?: boolean;
  className?: string;
  onClick?: () => void;
  event?: string;
  where?: string;
}) {
  const classes = `site-focus group inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors duration-200 ${VARIANTS[variant]} ${SIZES[size]} ${className ?? ""}`;
  const content = (
    <>
      {children}
      {arrow ? <ArrowIcon /> : null}
    </>
  );

  const tracking = event ? { "data-track": event, "data-track-where": where } : {};

  if (/^(https?:|tel:|mailto:|viber:)/.test(href)) {
    return (
      <a href={href} className={classes} onClick={onClick} {...tracking}>
        {content}
      </a>
    );
  }

  return (
    <SiteLink href={href} className={classes} onClick={onClick} {...tracking}>
      {content}
    </SiteLink>
  );
}
