"use client";

import { useInView } from "@/components/site/useInView";

const WAVE =
  "M0 10 C31 2 94 2 125 10 S219 18 250 10 S344 2 375 10 S469 18 500 10 S594 2 625 10 S719 18 750 10 S844 2 875 10 S969 18 1000 10";

export function WaveLine({ className }: { className?: string }) {
  const [ref, drawn] = useInView<SVGSVGElement>(0.6);

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox="0 0 1000 20"
      preserveAspectRatio="none"
      className={`block h-4 w-full text-accent/45 md:h-5 ${className ?? ""}`}
    >
      <path
        d={WAVE}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pathLength={1}
        strokeDasharray="1"
        strokeDashoffset={drawn ? 0 : 1}
        className="transition-[stroke-dashoffset] duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
      />
    </svg>
  );
}
