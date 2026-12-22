import type { ReactNode } from "react";
import Image from "next/image";
import { BrowserFrame, PhoneFrame } from "@/components/site/DeviceFrame";
import { CheckIcon } from "@/components/site/CheckIcon";
import { ChangeTime } from "@/components/site/play/change-time/ChangeTime";
import { Clients } from "@/components/site/play/clients/Clients";
import { Events } from "@/components/site/play/events/Events";
import { Looks } from "@/components/site/play/looks/Looks";
import { Loyalty } from "@/components/site/play/loyalty/Loyalty";
import { MoveExplainer } from "@/components/site/play/move/MoveExplainer";
import { NoGaps } from "@/components/site/play/no-gaps/NoGaps";
import { Promo } from "@/components/site/play/promo/Promo";
import { ReminderReview } from "@/components/site/play/reminder-review/ReminderReview";
import { StaffPage } from "@/components/site/play/staff-page/StaffPage";
import { StatsExplainer } from "@/components/site/play/stats/StatsExplainer";
import { TimeOff } from "@/components/site/play/time-off/TimeOff";
import { WalkIn } from "@/components/site/play/walk-in/WalkIn";
import { SHOTS } from "@/components/site/shots";
import salonPage from "@/components/site/play/looks/shots/bordo-siroki.png";
import salonPhone from "@/components/site/play/looks/shots/bordo-uski.png";
import { Section, SectionHeading } from "@/components/site/Section";
import {
  MARKETING_EXTRA_GROUPS,
  MARKETING_FEATURES,
  MARKETING_FEATURES_INTRO,
  type MarketingExtraGroup,
  type MarketingExtraId,
  type MarketingFeature,
  type MarketingFeatureId,
} from "@/lib/marketing";

const FEATURE_VISUALS: Record<MarketingFeatureId, ReactNode> = {
  raspored: (
    <div className="relative">
      <BrowserFrame
        shot="admin-raspored-desktop"
        alt="Raspored dana u adminu na računaru: kolona za svakog zaposlenog"
        sizes="(max-width: 64rem) 70vw, 380px"
        className="absolute left-0 top-16 hidden w-[80%] sm:block"
      />
      <MoveExplainer />
    </div>
  ),
  statistika: <StatsExplainer />,
};

/** A large block: what it is in words, and the picture that plays it. */
function Feature({ feature, flip }: { feature: MarketingFeature; flip: boolean }) {
  return (
    <article className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
      <div className={`site-rise ${flip ? "lg:order-2" : ""}`}>
        <h3 className="site-title font-display">{feature.title}</h3>
        <p className="site-body mt-4 text-foreground/85">{feature.body}</p>
        <ul className="site-body mt-5 space-y-3">
          {feature.points.map((point) => (
            <li key={point} className="flex gap-3">
              <CheckIcon className="mt-0.5 h-5 w-5 text-accent" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
        {feature.promise ? (
          <p className="site-body mt-6 flex gap-3 rounded-2xl bg-glow/70 px-4 py-3.5">
            <svg
              viewBox="0 0 20 20"
              className="mt-1 h-5 w-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <rect x="4" y="9" width="12" height="8" rx="2" />
              <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
            </svg>
            <span>
              <strong className="block font-semibold">{feature.promise.title}</strong>
              {feature.promise.body}
            </span>
          </p>
        ) : null}
      </div>
      <div className="site-rise">
        <div className="rounded-[2rem] bg-glow/70 px-5 py-8 sm:px-10 sm:py-10">
          {FEATURE_VISUALS[feature.id]}
        </div>
      </div>
    </article>
  );
}

/** From md up: a picture that stands still and rises out of the card's bottom edge. */
const Peek = ({ shot, alt }: { shot: "o-nama"; alt: string }) => (
  <div className="hidden justify-center px-6 md:flex">
    <PhoneFrame
      shot={shot}
      alt={alt}
      sizes="(max-width: 64rem) 55vw, 260px"
      crop="900 / 720"
      className="site-phone-peek w-[72%] max-w-[17rem]"
    />
  </div>
);

const Inset = ({ children }: { children: ReactNode }) => (
  <div className="px-5 pb-5 md:px-7 md:pb-7">{children}</div>
);

const ABOUT_ALT = "Stranica O nama sa galerijom i tekstom o salonu";

const EXTRA_VISUALS: Record<MarketingExtraId, ReactNode> = {
  "klijent-menja": <Inset><ChangeTime /></Inset>,
  "podsetnik-ocena": <Inset><ReminderReview /></Inset>,
  lojalnost: <Inset><Loyalty /></Inset>,
  "bez-rupa": <Inset><NoGaps /></Inset>,
  "rucni-upis": <Inset><WalkIn /></Inset>,
  odmor: <Inset><TimeOff /></Inset>,
  zaposleni: <Inset><StaffPage /></Inset>,
  klijenti: <Inset><Clients /></Inset>,
  obavestenja: <Inset><Events /></Inset>,
  izgled: <Inset><Looks /></Inset>,
  promocije: <Inset><Promo /></Inset>,
  "o-nama": (
    <>
      <div className="relative mx-5 min-h-56 grow overflow-hidden rounded-t-2xl border border-b-0 border-accent-muted/45 md:hidden">
        <Image
          src={SHOTS["o-nama"]}
          alt={ABOUT_ALT}
          fill
          sizes="74vw"
          className="object-cover object-top"
        />
      </div>
      <Peek shot="o-nama" alt={ABOUT_ALT} />
    </>
  ),
  domen: (
    <div
      aria-hidden="true"
      className="mx-5 flex grow flex-col overflow-hidden rounded-t-2xl border border-b-0 border-accent-muted/45 md:mx-7"
    >
      <div className="flex justify-center bg-surface px-4 py-2.5">
        <span className="flex items-center gap-2 rounded-full bg-background/15 px-5 py-1.5 text-base font-medium text-background">
          <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none">
            <rect x="4" y="9" width="12" height="8" rx="2" stroke="currentColor" strokeWidth="1.6" />
            <path d="M7 9V6.5a3 3 0 0 1 6 0V9" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          mojsalon.rs
        </span>
      </div>
      <Image
        src={salonPhone}
        alt=""
        sizes="74vw"
        className="h-0 min-h-44 w-full grow bg-[#F5E8CC] object-contain object-top md:hidden"
      />
      <Image
        src={salonPage}
        alt=""
        sizes="480px"
        className="hidden h-0 min-h-44 w-full grow object-cover object-top md:block"
      />
    </div>
  ),
};

/** Of six columns; a card takes two unless it is listed here. */
const EXTRA_SPAN: Partial<Record<MarketingExtraId, string>> = {
  izgled: "lg:col-span-4",
  "o-nama": "lg:col-span-3",
  domen: "lg:col-span-3",
};

/** Cards that belong together: a grid, and on a phone a row to swipe. */
function CardGroup({ group }: { group: MarketingExtraGroup }) {
  return (
    <div>
      <div className="site-rise max-w-2xl">
        <h3 className="site-title font-display">{group.title}</h3>
        <p className="site-body mt-3 text-foreground/85">{group.lead}</p>
      </div>
      <ul
        aria-label={group.title}
        className="site-swipe mt-7 grid gap-4 md:mt-9 md:grid-cols-2 md:gap-5 lg:grid-cols-6"
      >
        {group.items.map((extra) => (
          <li
            key={extra.id}
            className={`site-panel flex flex-col overflow-hidden ${EXTRA_SPAN[extra.id] ?? "lg:col-span-2"}`}
          >
            <div className="px-5 pb-6 pt-5 md:px-7 md:pt-7">
              <h4 className="site-h3">{extra.title}</h4>
              <p className="site-body mt-2 text-foreground/85">{extra.body}</p>
            </div>
            <div className="flex grow flex-col justify-end">{EXTRA_VISUALS[extra.id]}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the product does: groups of small cards with a large block between them. */
export function FeaturesSection() {
  return (
    <Section id="funkcije">
      <SectionHeading
        eyebrow={MARKETING_FEATURES_INTRO.eyebrow}
        title={MARKETING_FEATURES_INTRO.title}
        lead={MARKETING_FEATURES_INTRO.lead}
      />
      <div className="mt-12 space-y-16 md:mt-16 md:space-y-24">
        {MARKETING_EXTRA_GROUPS.map((group, index) => {
          const feature = MARKETING_FEATURES[index];
          return (
            <div key={group.title} className="space-y-16 md:space-y-24">
              <CardGroup group={group} />
              {feature ? <Feature feature={feature} flip={index % 2 === 1} /> : null}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
