"use client";

import Image from "next/image";
import Link from "next/link";
import { DEFAULT_HERO_SRC } from "@/lib/theme";

type LandingViewProps = {
  onReserve: () => void;
  heroUrl?: string;
  salonName?: string;
  aboutVisible?: boolean;
  /** Non-empty while online booking is paused; replaces the reserve button. */
  pausedMessage?: string;
  contactPhone?: string;
};

export function LandingView({
  onReserve,
  heroUrl = DEFAULT_HERO_SRC,
  salonName = "",
  aboutVisible = true,
  pausedMessage = "",
  contactPhone = "",
}: LandingViewProps) {
  const brand = salonName.trim() || "Demo";
  const src = heroUrl.trim() || DEFAULT_HERO_SRC;
  const unoptimized = src.startsWith("data:") || /\.svg(?:$|\?)/i.test(src);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(circle_at_top,var(--glow)_0%,var(--background)_50%)] text-foreground">
      <main className="mx-auto flex h-full w-full max-w-lg flex-col items-center justify-between px-6 py-10">
        <div className="pt-4 text-center">
          <h1 className="font-display text-4xl font-semibold tracking-wide md:text-5xl">
            {brand}
          </h1>
        </div>

        <div className="relative my-6 w-full flex-1 overflow-hidden rounded-3xl border border-accent-muted/25 bg-surface">
          <Image
            src={src}
            alt={brand}
            fill
            priority
            sizes="(max-width: 32rem) 100vw, 32rem"
            unoptimized={unoptimized}
            className="object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
        </div>

        {pausedMessage ? (
          <div className="mb-2 w-full rounded-3xl border border-accent-muted/40 px-5 py-4 text-center">
            <p className="text-sm text-muted">{pausedMessage}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {contactPhone.trim() ? (
                <a
                  href={`tel:${contactPhone.replace(/[^\d+]/g, "")}`}
                  className="rounded-full bg-accent px-5 py-2.5 font-display text-base font-medium text-on-accent transition hover:bg-accent-hover"
                >
                  Pozovi {contactPhone.trim()}
                </a>
              ) : null}
              {aboutVisible ? (
                <Link
                  href="/o-nama"
                  className="rounded-full border border-accent-muted/40 px-5 py-2.5 font-display text-base font-medium text-foreground transition hover:border-accent hover:text-accent-text"
                >
                  O nama
                </Link>
              ) : null}
            </div>
          </div>
        ) : aboutVisible ? (
          <div className="mb-2 grid w-full grid-cols-2 gap-2">
            <Link
              href="/o-nama"
              className="rounded-full border border-accent-muted/40 px-4 py-4 text-center font-display text-lg font-medium text-foreground transition hover:border-accent hover:text-accent-text"
            >
              O nama
            </Link>
            <button
              type="button"
              onClick={onReserve}
              className="rounded-full bg-accent px-4 py-4 font-display text-lg font-medium text-on-accent transition hover:bg-accent-hover"
            >
              Rezerviši
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onReserve}
            className="mb-2 w-full rounded-full bg-accent px-6 py-4 font-display text-lg font-medium text-on-accent transition hover:bg-accent-hover"
          >
            Rezerviši
          </button>
        )}
      </main>
    </div>
  );
}
