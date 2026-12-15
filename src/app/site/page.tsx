import Image from "next/image";
import { ArrowIcon } from "@/components/site/ArrowIcon";
import { FaqItem } from "@/components/site/FaqItem";
import { FeatureCollage } from "@/components/site/FeatureCollage";
import { IndustryCarousel } from "@/components/site/IndustryCarousel";
import { Reveal } from "@/components/site/Reveal";
import { SiteFinalCta } from "@/components/site/SiteFinalCta";
import { SitePricing } from "@/components/site/SitePricing";
import { SiteVideo } from "@/components/site/SiteVideo";
import { WaveLine } from "@/components/site/WaveLine";
import {
  MARKETING_DEMOS,
  MARKETING_FAQ,
  MARKETING_FEATURES,
  MARKETING_HOW,
  MARKETING_INDUSTRIES,
} from "@/lib/marketing";

const demoButton =
  "site-btn group inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-on-accent transition hover:bg-accent-hover";

export default function SiteHomePage() {
  return (
    <>
      <main className="mx-auto w-full max-w-5xl px-5 py-12 md:py-16">
        <section className="max-w-2xl">
          <h1 className="font-display text-4xl font-bold leading-tight text-accent md:text-5xl">
            Olakšajte zakazivanje Vama i Vašim klijentima
          </h1>
          <p className="mt-4 text-base leading-relaxed text-foreground md:text-lg">
            Klijenti zakazuju preko sajta, Vi vodite termine, upravljate sajtom
            i pratite performanse salona sve preko telefona kad god poželite.
          </p>
        </section>

        <SiteVideo />

        <section id="delatnosti" className="mt-20 scroll-mt-24">
          <div className="space-y-6 md:space-y-8">
            {MARKETING_HOW.map((item, index) => {
              const Heading = index === 0 ? "h2" : "h3";
              const wide = Boolean(item.points);
              const flipped = !wide && index % 2 === 1;
              return (
                <Reveal key={item.q} delay={index === 0 ? 0 : 80}>
                  <div className="site-card grid gap-4 rounded-3xl border border-accent-muted/40 bg-white/45 p-5 shadow-[0_10px_30px_rgba(85,38,61,0.08)] sm:p-7 md:grid-cols-5 md:items-center md:gap-8">
                    <div
                      className={
                        wide
                          ? "md:col-span-5"
                          : flipped
                            ? "md:order-2 md:col-span-2 md:text-right"
                            : "md:col-span-2"
                      }
                    >
                      <Heading className="font-display text-3xl font-bold leading-tight text-accent md:text-4xl">
                        {item.q}
                      </Heading>
                    </div>
                    <div
                      className={`border-l-4 border-accent py-1 pl-5 text-foreground ${
                        wide
                          ? "md:col-span-5"
                          : flipped
                            ? "md:col-span-3 md:border-l-0 md:border-r-4 md:pl-0 md:pr-5 md:text-right"
                            : "md:col-span-3"
                      }`}
                    >
                      <p className="text-base leading-relaxed">{item.a}</p>
                      {item.points ? (
                        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                          {item.points.map((point) => (
                            <li
                              key={point.text}
                              className={`flex gap-3 rounded-xl border border-accent-muted/40 p-3 text-base leading-relaxed ${
                                point.wide ? "sm:col-span-2" : ""
                              }`}
                            >
                              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                              <span>{point.text}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
          <Reveal>
            <IndustryCarousel items={MARKETING_INDUSTRIES} />
          </Reveal>
        </section>

        <WaveLine className="mt-10" />

        <section id="funkcije" className="mt-10 scroll-mt-24">
          <Reveal>
            <h2 className="font-display text-3xl font-bold text-accent md:text-4xl">Funkcije</h2>
          </Reveal>
          <div className="mt-10 space-y-16">
            {MARKETING_FEATURES.map((item, index) => {
              const imageRight = index % 2 === 0;
              return (
                <Reveal key={item.title}>
                  <article className="grid items-center gap-8 md:grid-cols-2">
                    <div className={imageRight ? undefined : "md:order-2"}>
                      <h3 className="font-display text-2xl font-bold text-accent md:text-3xl">{item.title}</h3>
                      {item.items ? (
                        <ul className="mt-4 max-w-md space-y-4">
                          {item.items.map((sub) => (
                            <li key={sub.title}>
                              <h4 className="text-base font-semibold">{sub.title}</h4>
                              <p className="mt-1 text-base leading-relaxed">
                                {sub.body}
                              </p>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-3 max-w-md text-base leading-relaxed">
                          {item.body}
                        </p>
                      )}
                    </div>
                    <FeatureCollage layout={item.layout} images={item.images} />
                  </article>
                </Reveal>
              );
            })}
          </div>
        </section>

        <WaveLine className="mt-10" />

        <section id="demo" className="mt-10 scroll-mt-24">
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

        <WaveLine className="mt-10" />

        <section id="cene" className="mt-10 scroll-mt-24">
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
      </main>
      <SiteFinalCta />
    </>
  );
}
