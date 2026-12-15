import Image from "next/image";
import { ArrowIcon } from "@/components/site/ArrowIcon";
import { FaqItem } from "@/components/site/FaqItem";
import { HeroSection } from "@/components/site/HeroSection";
import { CompareSection } from "@/components/site/CompareSection";
import { FeaturesSection } from "@/components/site/FeaturesSection";
import { Reveal } from "@/components/site/Reveal";
import { SiteFinalCta } from "@/components/site/SiteFinalCta";
import { StepsSection } from "@/components/site/StepsSection";
import { SitePricing } from "@/components/site/SitePricing";
import { WaveLine } from "@/components/site/WaveLine";
import {
  MARKETING_DEMOS,
  MARKETING_FAQ,
} from "@/lib/marketing";

const demoButton =
  "site-btn group inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-on-accent transition hover:bg-accent-hover";

export default function SiteHomePage() {
  return (
    <>
      <main>
        <HeroSection />
        <CompareSection />
        <FeaturesSection />
        <div className="mx-auto w-full max-w-5xl px-5 pb-4">
        <section id="demo" className="scroll-mt-24">
          <Reveal>
            <h2 className="font-display text-3xl font-bold text-accent md:text-4xl">Živi demo</h2>
            <p className="mt-2 max-w-xl text-sm">
              Isti kod kao Vaš sajt. Admin lozinka na demou je u samom adminu.
            </p>
          </Reveal>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {MARKETING_DEMOS.map((demo, index) => (
              <Reveal key={demo.title} delay={index * 100}>
                <article className="site-card h-full overflow-hidden rounded-2xl border border-accent-muted/40 bg-white/45 shadow-[0_10px_30px_rgba(85,38,61,0.08)]">
                  <div className="relative aspect-[16/9] w-full overflow-hidden md:aspect-[16/10]">
                    <Image
                      src={demo.image}
                      alt={demo.title}
                      fill
                      sizes="(max-width: 48rem) 100vw, 32rem"
                      className="object-cover object-center"
                    />
                  </div>
                  <div className="p-4 md:p-5">
                    <h3 className="text-base font-semibold text-accent md:text-lg">{demo.title}</h3>
                    <p className="mt-2 text-sm">{demo.body}</p>
                    <p className="mt-4 flex flex-wrap gap-2 text-sm">
                      <a href={demo.href} className={demoButton}>
                        Kako klijent vidi
                        <ArrowIcon />
                      </a>
                      <a
                        href={`${demo.href.replace(/\/$/, "")}/admin`}
                        className={demoButton}
                      >
                        Vaša stranica sa kontrolom
                        <ArrowIcon />
                      </a>
                    </p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        </div>
        <StepsSection />
        <div className="mx-auto w-full max-w-5xl px-5 pb-12 md:pb-16">
        <section id="cene" className="scroll-mt-24">
          <Reveal>
            <h2 className="font-display text-3xl font-bold text-accent md:text-4xl">Cene</h2>
            <p className="mt-2 max-w-xl text-sm">
              Jedna izrada, pa pretplata. Godinu unapred — izrada + 2 meseca su gratis.
            </p>
            <p className="mt-3 max-w-xl text-base font-bold">
              Nudimo pun povraćaj novca u prvih 30 dana ukoliko niste zadovoljni
            </p>
          </Reveal>
          <Reveal className="mt-6" delay={100}>
            <SitePricing />
          </Reveal>
        </section>

        <WaveLine className="mt-10" />

        <section id="pitanja" className="mt-10 scroll-mt-24">
          <Reveal>
            <h2 className="font-display text-3xl font-bold text-accent md:text-4xl">Česta pitanja</h2>
          </Reveal>
          <Reveal className="mt-6 space-y-2" delay={100}>
            {MARKETING_FAQ.map((item) => (
              <FaqItem key={item.q} question={item.q} answer={item.a} />
            ))}
          </Reveal>
        </section>
        </div>
      </main>
      <SiteFinalCta />
    </>
  );
}
