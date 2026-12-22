import type { CSSProperties, ReactNode } from "react";
import { BrowserFrame, PhoneFrame } from "@/components/site/DeviceFrame";
import { CheckIcon } from "@/components/site/CheckIcon";
import { MessageCard } from "@/components/site/MessageCard";
import { MoveExplainer } from "@/components/site/play/move/MoveExplainer";
import { NoGaps } from "@/components/site/play/no-gaps/NoGaps";
import { Section, SectionHeading } from "@/components/site/Section";
import {
  MARKETING_EXTRAS,
  MARKETING_EXTRAS_TITLE,
  MARKETING_FEATURES,
  MARKETING_FEATURES_INTRO,
  MARKETING_SAMPLE_REVIEW,
  type MarketingExtraId,
  type MarketingFeatureId,
} from "@/lib/marketing";

const PAIR_SIZES = "(max-width: 64rem) 40vw, 230px";

const Stage = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-[2rem] bg-glow/70 px-5 py-8 sm:px-10 sm:py-10 ${className ?? ""}`}>
    {children}
  </div>
);

const FEATURE_VISUALS: Record<MarketingFeatureId, ReactNode> = {
  zakazivanje: (
    <Stage>
      <div className="mx-auto flex max-w-md items-start justify-center gap-4 sm:gap-6">
        <PhoneFrame
          shot="klijent-usluge"
          alt="Izbor usluga na sajtu salona, sa zbirom trajanja i cene"
          sizes={PAIR_SIZES}
          className="w-1/2"
        />
        <PhoneFrame
          shot="klijent-termin"
          alt="Izbor dana i slobodnog termina"
          sizes={PAIR_SIZES}
          crop="900 / 1640"
          className="mt-10 w-1/2"
        />
      </div>
    </Stage>
  ),
  zahtevi: (
    <Stage>
      <div className="mx-auto flex max-w-md items-start justify-center gap-4 sm:gap-6">
        <PhoneFrame
          shot="admin-cekaju"
          alt="Zahtevi koji čekaju potvrdu u adminu, sa dugmadima Potvrdi i Otkaži"
          sizes={PAIR_SIZES}
          className="w-1/2"
        />
        <PhoneFrame
          shot="admin-pomeri"
          alt="Prozor za pomeranje termina sa poljima Početak i Trajanje"
          sizes={PAIR_SIZES}
          className="mt-10 w-1/2"
        />
      </div>
    </Stage>
  ),
  raspored: (
    <Stage>
      <div className="relative">
        <BrowserFrame
          shot="admin-raspored-desktop"
          alt="Raspored dana u adminu na računaru: kolona za svakog zaposlenog"
          sizes="(max-width: 64rem) 70vw, 380px"
          className="absolute left-0 top-16 hidden w-[80%] sm:block"
        />
        <MoveExplainer />
      </div>
    </Stage>
  ),
  statistika: (
    <Stage>
      <div className="relative mx-auto max-w-sm pb-10">
        <div className="flex justify-end">
          <PhoneFrame
            shot="admin-statistika-pregled"
            alt="Statistika u adminu: broj rezervacija, zarada i ko se nije pojavio"
            sizes="(max-width: 64rem) 50vw, 250px"
            crop="900 / 1640"
            className="w-[66%]"
          />
        </div>
        <MessageCard
          channel="telegram"
          when="21:00"
          title={MARKETING_SAMPLE_REVIEW.title}
          rows={MARKETING_SAMPLE_REVIEW.rows}
          footer={MARKETING_SAMPLE_REVIEW.footer}
          className="absolute bottom-0 left-0 max-w-[14.5rem]"
        />
      </div>
    </Stage>
  ),
};

const PEEK_SIZES = "(max-width: 64rem) 55vw, 200px";

const EXTRA_VISUALS: Partial<Record<MarketingExtraId, ReactNode>> = {
  izgled: (
    <div className="mt-8 flex items-end justify-center gap-3 px-2 sm:gap-6 sm:px-8">
      <PhoneFrame
        shot="pocetna-zlatni"
        alt="Sajt salona u tamnom zlatnom izgledu"
        sizes="(max-width: 64rem) 28vw, 180px"
        crop="900 / 1150"
        className="site-phone-peek w-[30%]"
      />
      <PhoneFrame
        shot="pocetna-sljiva"
        alt="Isti sajt u izgledu Šljiva"
        sizes="(max-width: 64rem) 28vw, 180px"
        crop="900 / 1300"
        className="site-phone-peek w-[30%]"
      />
      <PhoneFrame
        shot="pocetna-krem"
        alt="Isti sajt u svetlom krem izgledu"
        sizes="(max-width: 64rem) 28vw, 180px"
        crop="900 / 1150"
        className="site-phone-peek w-[30%]"
      />
    </div>
  ),
  promocije: (
    <div className="mt-8 px-6 pb-6 md:px-7 md:pb-7">
      <div className="rounded-2xl bg-surface p-5 text-background">
        <p className="site-eyebrow text-accent-muted">Prolećna akcija</p>
        <p className="mt-2 text-lg font-semibold">Manikir gel lak</p>
        <p className="mt-1 flex items-baseline gap-3">
          <span className="font-display text-3xl font-semibold text-accent">2.000 RSD</span>
          <span className="site-strike text-base text-background/60 line-through">2.500</span>
        </p>
        <p className="mt-3 text-sm text-background/70">Ponedeljak–sreda · važi do 31. marta</p>
      </div>
    </div>
  ),
  lojalnost: (
    <div className="mt-8 px-6 pb-6 md:px-7 md:pb-7">
      <div className="rounded-2xl bg-glow/70 p-5">
        <div className="flex gap-2" aria-hidden="true">
          {[true, true, true, false, false].map((filled, index) => (
            <span
              key={index}
              style={{ "--i": index } as CSSProperties}
              className={`flex h-9 w-9 items-center justify-center rounded-full ${
                filled
                  ? "site-pop bg-accent text-on-accent"
                  : "border-2 border-dashed border-muted/50"
              }`}
            >
              {filled ? (
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none">
                  <path
                    d="m5 10.5 3.2 3.2L15 7"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : null}
            </span>
          ))}
        </div>
        <p className="mt-3 text-base font-semibold">3 od 5 pečata</p>
        <p className="text-sm text-muted">Nagrada: besplatan manikir</p>
      </div>
    </div>
  ),
  "bez-rupa": (
    <div className="mt-8 px-6 pb-6 md:px-7 md:pb-7">
      <NoGaps />
    </div>
  ),
  klijenti: (
    <div className="mt-8 flex justify-center px-6">
      <PhoneFrame
        shot="admin-klijenti"
        alt="Lista klijenata u adminu sa brojem dolazaka"
        sizes={PEEK_SIZES}
        crop="900 / 1050"
        className="site-phone-peek w-[72%]"
      />
    </div>
  ),
  "o-nama": (
    <div className="mt-8 flex justify-center px-6">
      <PhoneFrame
        shot="o-nama"
        alt="Stranica O nama sa galerijom i tekstom o salonu"
        sizes={PEEK_SIZES}
        crop="900 / 1050"
        className="site-phone-peek w-[72%]"
      />
    </div>
  ),
  zaposleni: (
    <div className="mt-6 flex flex-wrap gap-2 px-6 pb-6 md:px-7 md:pb-7" aria-hidden="true">
      {[
        ["Mila", "bg-accent"],
        ["Sara", "bg-muted"],
        ["Nina", "bg-accent-muted"],
        ["Ivana", "bg-foreground"],
      ].map(([name, dot]) => (
        <span
          key={name}
          className="flex items-center gap-2 rounded-full border border-accent-muted/45 px-3.5 py-1.5 text-base font-medium"
        >
          <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
          {name}
          <span className="text-sm font-normal text-muted">09–18</span>
        </span>
      ))}
    </div>
  ),
  domen: (
    <div className="mt-6 px-6 pb-6 md:px-7 md:pb-7" aria-hidden="true">
      <div className="flex items-center gap-2.5 rounded-full border border-accent-muted/45 bg-background/60 px-4 py-2.5 text-base">
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-muted" fill="none">
          <rect x="4" y="9" width="12" height="8" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M7 9V6.5a3 3 0 0 1 6 0V9" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <span className="font-medium">mojsalon.rs</span>
      </div>
    </div>
  ),
};

const EXTRA_SPAN: Record<MarketingExtraId, string> = {
  izgled: "lg:col-span-4",
  promocije: "lg:col-span-2",
  lojalnost: "lg:col-span-2",
  klijenti: "lg:col-span-2",
  "o-nama": "lg:col-span-2",
  "bez-rupa": "lg:col-span-2",
  zaposleni: "lg:col-span-2",
  domen: "lg:col-span-2",
};

export function FeaturesSection() {
  return (
    <Section id="funkcije">
      <SectionHeading
        eyebrow={MARKETING_FEATURES_INTRO.eyebrow}
        title={MARKETING_FEATURES_INTRO.title}
        lead={MARKETING_FEATURES_INTRO.lead}
      />

      <div className="mt-14 space-y-16 md:mt-20 md:space-y-24">
        {MARKETING_FEATURES.map((feature, index) => (
          <article
            key={feature.id}
            className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16"
          >
            <div className={`site-rise ${index % 2 === 1 ? "lg:order-2" : ""}`}>
              <p className="site-eyebrow text-muted">{feature.eyebrow}</p>
              <h3 className="site-title font-display mt-3">{feature.title}</h3>
              <p className="site-body mt-4 text-foreground/85">{feature.body}</p>
              <ul className="site-body mt-5 space-y-3">
                {feature.points.map((point) => (
                  <li key={point} className="flex gap-3">
                    <CheckIcon className="mt-0.5 h-5 w-5 text-accent" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="site-rise">{FEATURE_VISUALS[feature.id]}</div>
          </article>
        ))}
      </div>

      <div className="mt-20 md:mt-28">
        <h3 className="site-h2 font-display site-rise">{MARKETING_EXTRAS_TITLE}</h3>
        <ul className="mt-8 grid gap-4 md:mt-10 md:grid-cols-2 md:gap-5 lg:grid-cols-6">
          {MARKETING_EXTRAS.map((extra) => (
            <li
              key={extra.id}
              className={`site-panel site-rise site-view flex flex-col overflow-hidden ${EXTRA_SPAN[extra.id]}`}
            >
              <div className="px-6 pt-6 md:px-7 md:pt-7">
                <h4 className="site-h3">{extra.title}</h4>
                <p className="site-body mt-2 text-foreground/85">{extra.body}</p>
              </div>
              <div className="mt-auto">{EXTRA_VISUALS[extra.id]}</div>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
