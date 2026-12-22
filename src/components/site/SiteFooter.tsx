import { SITE_CONTAINER } from "@/components/site/Section";
import { SiteLink } from "@/components/site/SiteLink";
import { PRIVACY_PATH, PRIVACY_TITLE } from "@/lib/privacy-policy";
import { BRAND_NAME, MARKETING_FOOTER_TAGLINE, MARKETING_NAV } from "@/lib/marketing";

const linkClass =
  "site-focus inline-flex min-h-11 items-center rounded-md text-background/80 transition-colors hover:text-background";

export function SiteFooter() {
  const phone = process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim();

  return (
    <footer className="site-on-dark bg-surface text-background">
      <div
        className={`${SITE_CONTAINER} flex flex-col gap-8 border-t border-background/12 py-10 md:flex-row md:items-start md:justify-between`}
      >
        <div className="max-w-xs">
          <p className="font-display text-xl font-semibold tracking-tight">
            Bez<span className="text-accent">Poziva</span>
          </p>
          <p className="mt-2 text-base leading-relaxed text-background/70">
            {MARKETING_FOOTER_TAGLINE}
          </p>
        </div>
        <nav aria-label="Linkovi u podnožju">
          <ul className="grid grid-cols-2 gap-x-10 text-base sm:flex sm:flex-wrap sm:gap-x-8">
            {MARKETING_NAV.map((item) => (
              <li key={item.href}>
                <SiteLink href={item.href} className={linkClass}>
                  {item.label}
                </SiteLink>
              </li>
            ))}
            <li>
              <SiteLink href="/kontakt" className={linkClass}>
                Kontakt
              </SiteLink>
            </li>
            {phone ? (
              <li>
                <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={linkClass}>
                  {phone}
                </a>
              </li>
            ) : null}
          </ul>
        </nav>
      </div>
      <div
        className={`${SITE_CONTAINER} flex flex-wrap items-center gap-x-6 pb-8 text-sm text-background/55`}
      >
        <span>
          © {new Date().getFullYear()} {BRAND_NAME}
        </span>
        <SiteLink
          href={PRIVACY_PATH}
          className="site-focus inline-flex min-h-11 items-center rounded-md transition-colors hover:text-background"
        >
          {PRIVACY_TITLE}
        </SiteLink>
      </div>
    </footer>
  );
}
