"use client";

import Image from "next/image";
import Link from "next/link";
import { mapsUrl } from "@/lib/maps";
import { DEFAULT_HERO_SRC } from "@/lib/theme";

type LandingViewProps = {
  onReserve: () => void;
  heroUrl?: string;
  salonName?: string;
  aboutVisible?: boolean;
  /** Non-empty while online booking is paused; replaces the reserve button. */
  pausedMessage?: string;
  contactPhone?: string;
  address?: string;
  /** „Danas 09:00 – 18:00“, or that the salon is closed today. */
  todayLine?: string;
};

const PRIMARY_BUTTON =
  "rounded-full bg-accent text-center font-semibold text-on-accent transition hover:bg-accent-hover";
const QUIET_BUTTON =
  "rounded-full border border-accent-muted/40 text-center font-semibold text-foreground transition hover:border-accent hover:text-accent-text";

export function LandingView({
  onReserve,
  heroUrl = DEFAULT_HERO_SRC,
  salonName = "",
  aboutVisible = true,
  pausedMessage = "",
  contactPhone = "",
  address = "",
  todayLine = "",
}: LandingViewProps) {
  const brand = salonName.trim() || "Demo";
  const src = heroUrl.trim() || DEFAULT_HERO_SRC;
  const unoptimized = src.startsWith("data:") || /\.svg(?:$|\?)/i.test(src);
  // Where the salon is and whether it works today: what a visitor looks for
  // before anything else.
  const place = address.trim();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(circle_at_top,var(--glow)_0%,var(--background)_50%)] text-foreground">
      {/* A phone gets name, photo, buttons from top to bottom. A wide screen
          gets the photo on the left, the rest beside it. */}
      <main className="mx-auto flex h-full w-full max-w-lg flex-col items-center justify-between px-6 py-10 lg:grid lg:max-w-5xl lg:grid-cols-2 lg:grid-rows-[1fr_auto_auto_1fr] lg:items-stretch lg:justify-normal lg:gap-x-14 lg:px-10 lg:py-12">
        <div className="pt-4 text-center lg:col-start-2 lg:row-start-2 lg:pt-0 lg:text-left">
          <h1 className="font-display text-4xl font-semibold tracking-wide md:text-5xl lg:text-6xl">
            {brand}
          </h1>
          {place || todayLine ? (
            <p className="mt-2 text-sm text-muted lg:mt-4 lg:text-base">
              {place ? (
                <a
                  href={mapsUrl(place, salonName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${place}, otvori na mapi`}
                  className="underline decoration-accent-muted/50 underline-offset-4 transition hover:text-accent-text hover:decoration-current"
                >
                  {place}
                </a>
              ) : null}
              {place && todayLine ? " · " : null}
              {todayLine}
            </p>
          ) : null}
        </div>

        <div className="relative my-6 w-full flex-1 overflow-hidden rounded-3xl border border-accent-muted/25 bg-surface lg:col-start-1 lg:row-span-full lg:row-start-1 lg:my-0">
          <Image
            src={src}
            alt={brand}
            fill
            preload
            sizes="(min-width: 64rem) 30rem, (max-width: 32rem) 100vw, 32rem"
            unoptimized={unoptimized}
            className="object-cover"
          />
          <div className="hero-fade pointer-events-none absolute inset-0" />
        </div>

        <div className="mb-2 w-full lg:col-start-2 lg:row-start-3 lg:mt-10 lg:mb-0 lg:max-w-md">
          {pausedMessage ? (
            <div className="w-full rounded-2xl border border-accent-muted/40 px-5 py-4 text-center lg:text-left">
              <p className="text-sm text-muted">{pausedMessage}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2 lg:justify-start">
                {contactPhone.trim() ? (
                  <a
                    href={`tel:${contactPhone.replace(/[^\d+]/g, "")}`}
                    className={`${PRIMARY_BUTTON} px-5 py-2.5`}
                  >
                    Pozovi {contactPhone.trim()}
                  </a>
                ) : null}
                {aboutVisible ? (
                  <Link href="/o-nama" className={`${QUIET_BUTTON} px-5 py-2.5`}>
                    O nama
                  </Link>
                ) : null}
              </div>
            </div>
          ) : aboutVisible ? (
            <div className="grid w-full grid-cols-2 gap-2">
              <Link
                href="/o-nama"
                className={`${QUIET_BUTTON} px-4 py-4 text-lg`}
              >
                O nama
              </Link>
              <button
                type="button"
                onClick={onReserve}
                className={`${PRIMARY_BUTTON} px-4 py-4 text-lg`}
              >
                Rezerviši
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onReserve}
              className={`${PRIMARY_BUTTON} w-full px-6 py-4 text-lg`}
            >
              Rezerviši
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
