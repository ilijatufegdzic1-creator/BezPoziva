"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * A link inside the marketing site. On bezpoziva.rs the site lives at "/", on
 * every other host (previews, localhost) at "/site", so the address is worked
 * out from where the page is shown. `href` is "/", "/kontakt" or "#cene".
 */
export function SiteLink({
  href,
  ...props
}: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const pathname = usePathname();
  const prefix = pathname.startsWith("/site") ? "/site" : "";
  const home = prefix || "/";
  const resolved = href.startsWith("#")
    ? `${home}${href}`
    : href === "/"
      ? home
      : `${prefix}${href}`;

  return <Link href={resolved} {...props} />;
}
