import Image from "next/image";
import { Section, SectionHeading } from "@/components/site/Section";
import { SiteButton } from "@/components/site/SiteButton";
import { MARKETING_DEMO_INTRO, MARKETING_DEMOS } from "@/lib/marketing";

/** The two live demo salons, each opened as a client or as the owner. */
export function DemoSection() {
  return (
    <Section id="demo" tone="glow">
      <SectionHeading
        eyebrow={MARKETING_DEMO_INTRO.eyebrow}
        title={MARKETING_DEMO_INTRO.title}
        lead={MARKETING_DEMO_INTRO.lead}
      />
      <ul className="mt-10 grid gap-4 md:mt-14 md:grid-cols-2 md:gap-6">
        {MARKETING_DEMOS.map((demo) => (
          <li key={demo.title} className="site-panel site-lift site-rise overflow-hidden">
            <div className="relative aspect-[16/9] w-full">
              <Image
                src={demo.image}
                alt=""
                fill
                sizes="(max-width: 48rem) 100vw, 544px"
                className="object-cover"
              />
            </div>
            <div className="p-6 md:p-7">
              <h3 className="site-h3">{demo.title}</h3>
              <p className="site-body mt-1 text-foreground/85">{demo.body}</p>
              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <SiteButton
                  href={demo.href}
                  arrow
                  event={MARKETING_DEMO_INTRO.event}
                  where={`${demo.title}, klijent`}
                >
                  {MARKETING_DEMO_INTRO.clientCta}
                  <span className="sr-only">: {demo.title}</span>
                </SiteButton>
                <SiteButton
                  href={`${demo.href.replace(/\/$/, "")}/admin`}
                  variant="secondary"
                  event={MARKETING_DEMO_INTRO.event}
                  where={`${demo.title}, admin`}
                >
                  {MARKETING_DEMO_INTRO.adminCta}
                  <span className="sr-only">: {demo.title}</span>
                </SiteButton>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
