import { Section, SectionHeading } from "@/components/site/Section";
import { SiteButton } from "@/components/site/SiteButton";
import { MARKETING_CTA_EVENT, MARKETING_HERO, MARKETING_STEPS } from "@/lib/marketing";

/** How an owner gets the site: three steps and the way to start. */
export function StepsSection() {
  return (
    <Section>
      <SectionHeading
        eyebrow={MARKETING_STEPS.eyebrow}
        title={MARKETING_STEPS.title}
        lead={MARKETING_STEPS.lead}
      />
      <ol className="mt-10 grid gap-4 md:mt-14 md:grid-cols-3 md:gap-6">
        {MARKETING_STEPS.items.map((step, index) => (
          <li key={step.title} className="site-panel site-rise flex gap-4 p-6 md:block md:p-7">
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-foreground font-display text-xl font-semibold text-background"
            >
              {index + 1}
            </span>
            <div className="md:mt-5">
              <h3 className="site-h3">{step.title}</h3>
              <p className="site-body mt-2 text-foreground/85">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-10">
        <SiteButton href="/kontakt" size="lg" arrow event={MARKETING_CTA_EVENT} where="kako do sajta">
          {MARKETING_HERO.primaryCta}
        </SiteButton>
      </div>
    </Section>
  );
}
