"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AboutEmployee } from "@/lib/about-page";

type AboutTeamCarouselProps = {
  employees: AboutEmployee[];
};

/**
 * Fills its frame from the top, so a tall frame never cuts a forehead. With
 * no photo the person's initial stands in, in the salon's heading font.
 */
function Portrait({
  employee,
  sizes,
}: {
  employee: AboutEmployee;
  sizes: string;
}) {
  const photo = employee.photoUrl;
  if (!photo) {
    return (
      <div
        aria-hidden
        className="font-display flex h-full items-center justify-center text-4xl text-accent-text/70"
      >
        {employee.name.trim().charAt(0).toUpperCase()}
      </div>
    );
  }
  return (
    <Image
      src={photo}
      alt={employee.name}
      fill
      sizes={sizes}
      unoptimized={photo.startsWith("data:") || /\.svg(?:$|\?)/i.test(photo)}
      className="object-cover object-top"
    />
  );
}

export function AboutTeamCarousel({ employees }: AboutTeamCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const syncButtons = useCallback(() => {
    const node = scrollerRef.current;
    if (!node) {
      setCanPrev(false);
      setCanNext(false);
      return;
    }
    const maxScroll = node.scrollWidth - node.clientWidth;
    setCanPrev(node.scrollLeft > 4);
    setCanNext(maxScroll > 4 && node.scrollLeft < maxScroll - 4);
  }, []);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    syncButtons();
    node.addEventListener("scroll", syncButtons, { passive: true });
    window.addEventListener("resize", syncButtons);
    return () => {
      node.removeEventListener("scroll", syncButtons);
      window.removeEventListener("resize", syncButtons);
    };
  }, [employees, syncButtons]);

  const scrollByCard = (direction: -1 | 1) => {
    const node = scrollerRef.current;
    if (!node) return;
    const amount = Math.max(160, Math.round(node.clientWidth * 0.55));
    node.scrollBy({ left: direction * amount, behavior: "smooth" });
  };

  if (employees.length === 0) return null;

  // One person is not a row of cards: the photo stands beside the words.
  if (employees.length === 1) {
    const [only] = employees;
    return (
      <article className="flex items-start gap-4 lg:max-w-3xl lg:gap-8">
        <div className="relative aspect-[4/5] w-28 shrink-0 overflow-hidden rounded-2xl border border-accent-muted/25 bg-surface sm:w-36 lg:w-56">
          <Portrait employee={only} sizes="(min-width: 1024px) 14rem, 9rem" />
        </div>
        <div className="min-w-0 flex-1 pt-1 lg:pt-3">
          <h3 className="text-base font-semibold lg:text-xl">{only.name}</h3>
          {only.aboutBio ? (
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-muted lg:mt-3 lg:text-base">
              {only.aboutBio}
            </p>
          ) : null}
        </div>
      </article>
    );
  }

  // On a wide screen nobody is left alone in a row: two stand as a pair,
  // four in one line, any other number three across.
  const wideGrid =
    employees.length === 2
      ? "lg:max-w-2xl lg:grid-cols-2"
      : employees.length === 4
        ? "lg:grid-cols-4"
        : "lg:grid-cols-3";

  return (
    <div>
      <div
        ref={scrollerRef}
        className={`-mx-6 flex gap-3 overflow-x-auto px-6 pb-2 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:grid lg:gap-6 lg:overflow-visible lg:px-0 lg:pb-0 ${wideGrid}`}
      >
        {employees.map((employee) => {
          return (
            <article key={employee.id} className="w-40 shrink-0 lg:w-auto lg:shrink">
              <div className="relative aspect-[4/5] w-40 overflow-hidden rounded-2xl border border-accent-muted/25 bg-surface lg:w-full">
                <Portrait
                  employee={employee}
                  sizes="(min-width: 1024px) 30vw, 10rem"
                />
              </div>
              <h3 className="mt-2 text-sm font-medium lg:text-base">
                {employee.name}
              </h3>
              {employee.aboutBio ? (
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-muted lg:text-sm">
                  {employee.aboutBio}
                </p>
              ) : null}
            </article>
          );
        })}
      </div>

      {employees.length > 1 ? (
        <div className="mt-3 flex items-center justify-center gap-3 lg:hidden">
          <button
            type="button"
            aria-label="Prethodni"
            disabled={!canPrev}
            onClick={() => scrollByCard(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-accent-muted/40 text-foreground transition hover:border-accent hover:text-accent-text disabled:cursor-default disabled:opacity-35"
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Sledeći"
            disabled={!canNext}
            onClick={() => scrollByCard(1)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-accent-muted/40 text-foreground transition hover:border-accent hover:text-accent-text disabled:cursor-default disabled:opacity-35"
          >
            →
          </button>
        </div>
      ) : null}
    </div>
  );
}
