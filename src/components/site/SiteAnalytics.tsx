"use client";

import { useEffect } from "react";
import { track } from "@vercel/analytics";
import { Analytics } from "@vercel/analytics/next";

/**
 * Visits to the marketing pages, plus one listener for the clicks worth
 * counting: any element with data-track="Event name" (and optionally
 * data-track-where) is reported. No cookies are set.
 */
export function SiteAnalytics() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const marked = event.target.closest<HTMLElement>("[data-track]");
      const name = marked?.dataset.track;
      if (!name) return;
      const where = marked.dataset.trackWhere;
      track(name, where ? { mesto: where } : undefined);
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return <Analytics />;
}
