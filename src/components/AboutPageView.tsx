import Image from "next/image";
import Link from "next/link";
import { AboutTeamCarousel } from "@/components/AboutTeamCarousel";
import { HoursSummaryList } from "@/components/HoursSummaryList";
import { SalonContactInfo } from "@/components/SalonContactInfo";
import type { AboutPageData } from "@/lib/about-page";
import { PRIVACY_PATH, PRIVACY_TITLE } from "@/lib/privacy-policy";

export function AboutPageView({
  data,
  instagramUrl = "",
}: {
  data: AboutPageData;
  instagramUrl?: string;
}) {
  const brand = data.salonName.trim() || "Demo";
  const hasGallery = data.images.length > 0;
  const hasText = Boolean(data.aboutText.trim());
  const showTeam = data.aboutTeamVisible && data.employees.length > 0;
  const hasHours = data.salonHours.length > 0;

  return (
    <div className="min-h-dvh bg-[radial-gradient(circle_at_top,var(--glow)_0%,var(--background)_50%)] text-foreground">
      <main className="mx-auto w-full max-w-lg px-6 py-8 lg:max-w-5xl lg:px-8 lg:py-12">
        <div className="mb-6 flex items-center justify-between gap-3 lg:mb-10">
          <Link
            href="/"
            className="rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text"
          >
            ← Nazad
          </Link>
          <h1 className="font-display text-2xl font-semibold tracking-wide lg:text-3xl">
            O nama
          </h1>
          <span className="w-14" aria-hidden />
        </div>

        {hasGallery ? (
          <section className="mb-8 lg:mb-12">
            <div className="-mx-6 flex gap-3 overflow-x-auto px-6 pb-2 max-lg:scroll-strip lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0">
              {data.images.map((image) => {
                const unoptimized =
                  image.url.startsWith("data:") ||
                  /\.svg(?:$|\?)/i.test(image.url);
                return (
                  <div
                    key={image.id}
                    className="relative h-72 w-[88%] shrink-0 overflow-hidden rounded-2xl border border-accent-muted/25 bg-surface sm:w-80 lg:h-64 lg:w-auto lg:shrink"
                  >
                    <Image
                      src={image.url}
                      alt={brand}
                      fill
                      sizes="(min-width: 1024px) 30vw, (max-width: 32rem) 88vw, 20rem"
                      unoptimized={unoptimized}
                      className="object-cover"
                    />
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        <section className="mb-10 lg:mb-12 lg:max-w-3xl">
          <h2 className="font-display text-xl font-semibold lg:text-2xl">
            {brand}
          </h2>
          {hasText ? (
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted lg:text-base">
              {data.aboutText}
            </p>
          ) : (
            <p className="mt-3 text-sm text-muted lg:text-base">
              Uskoro više informacija o salonu.
            </p>
          )}
        </section>

        {showTeam ? (
          <section className="mb-8 lg:mb-12">
            <h2 className="mb-4 font-display text-xl font-semibold lg:text-2xl">
              Tim
            </h2>
            <AboutTeamCarousel employees={data.employees} />
          </section>
        ) : null}

        {hasHours ? (
          <section className="mb-8 lg:mb-10">
            <h2 className="mb-3 font-display text-xl font-semibold lg:text-2xl">
              Radno vreme
            </h2>
            <HoursSummaryList
              hours={data.salonHours}
              className="space-y-1.5 lg:max-w-md"
            />
          </section>
        ) : null}

        <SalonContactInfo
          contactPhone={data.contactPhone}
          address={data.address}
          salonName={data.salonName}
          instagramUrl={instagramUrl}
          className="mb-6 space-y-2 px-1 py-1 text-sm"
        />

        <Link
          href="/?rezervisi=1"
          className="mb-4 flex w-full items-center justify-center rounded-full bg-accent px-6 py-4 text-lg font-semibold text-on-accent transition hover:bg-accent-hover lg:inline-flex lg:w-auto lg:min-w-[14rem] lg:px-10"
        >
          Rezerviši
        </Link>

        <p className="mt-6 text-center text-xs text-muted lg:text-left">
          <Link
            href={PRIVACY_PATH}
            className="underline-offset-2 hover:underline"
          >
            {PRIVACY_TITLE}
          </Link>
        </p>
      </main>
    </div>
  );
}
