import { Section } from "@/components/site/Section";
import { SiteButton } from "@/components/site/SiteButton";
import {
  MARKETING_CTA_EVENT,
  MARKETING_FAQ,
  MARKETING_FAQ_LEAD,
  MARKETING_FAQ_TITLE,
} from "@/lib/marketing";

/** Questions an owner asks before ordering. Native disclosure, so it opens without scripts. */
export function FaqSection() {
  return (
    <Section id="pitanja">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16">
        <div className="site-rise">
          <h2 className="site-h2">{MARKETING_FAQ_TITLE}</h2>
          <p className="site-lead mt-4 text-foreground/85">{MARKETING_FAQ_LEAD}</p>
          <SiteButton
            href="/kontakt"
            variant="secondary"
            className="mt-6"
            event={MARKETING_CTA_EVENT}
            where="pitanja"
          >
            Pišite nam
          </SiteButton>
        </div>
        <div className="site-rise border-t border-accent-muted/45">
          {MARKETING_FAQ.map((item) => (
            <details key={item.q} className="site-faq group border-b border-accent-muted/45">
              <summary className="site-focus flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-foreground/30 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
                    <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </span>
              </summary>
              <p className="site-body max-w-2xl pb-6 pr-10 text-foreground/85">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}
