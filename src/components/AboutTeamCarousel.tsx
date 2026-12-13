"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AboutEmployee } from "@/lib/about-page";

type AboutTeamCarouselProps = {
  employees: AboutEmployee[];
};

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

  return (
    <div>
      <div
        ref={scrollerRef}
        className="-mx-6 flex gap-3 overflow-x-auto px-6 pb-2 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-0 lg:pb-0"
      >
        {employees.map((employee) => {
          const photo = employee.photoUrl;
          const unoptimized =
            Boolean(photo) &&
            (photo!.startsWith("data:") || /\.svg(?:$|\?)/i.test(photo!));
          return (
            <article key={employee.id} className="w-40 shrink-0 lg:w-auto lg:shrink">
              <div className="relative h-36 w-40 overflow-hidden rounded-2xl border border-accent-muted/25 bg-surface lg:h-48 lg:w-full">
                {photo ? (
                  <Image
                    src={photo}
                    alt={employee.name}
                    fill
                    sizes="(min-width: 1024px) 30vw, 10rem"
                    unoptimized={unoptimized}
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted">
                    Bez slike
                  </div>
                )}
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
