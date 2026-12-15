import { CheckIcon } from "@/components/site/CheckIcon";
import { Section } from "@/components/site/Section";
import { MARKETING_COMPARE } from "@/lib/marketing";

const CrossIcon = () => (
  <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
    <circle cx="10" cy="10" r="9" fill="currentColor" opacity="0.16" />
    <path d="m7 7 6 6M13 7l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** The day without and with online booking, side by side. */
export function CompareSection() {
  const [start, ...rest] = MARKETING_COMPARE.title.split(". ");
  const end = rest.join(". ");

  return (
    <Section tone="plum">
      <h2 className="site-h2 site-rise max-w-2xl">
        {start}. <span className="text-accent">{end}</span>
      </h2>
      <div className="mt-10 grid gap-4 md:mt-14 md:grid-cols-2 md:gap-6">
        <div className="site-rise rounded-[1.25rem] border border-background/18 p-6 md:p-8">
          <h3 className="site-eyebrow text-accent-muted">{MARKETING_COMPARE.beforeLabel}</h3>
          <ul className="site-body mt-5 space-y-4 text-background/75">
            {MARKETING_COMPARE.rows.map((row) => (
              <li key={row.before} className="flex gap-3">
                <span className="mt-0.5 text-accent-muted">
                  <CrossIcon />
                </span>
                {row.before}
              </li>
            ))}
          </ul>
        </div>
        <div className="site-rise rounded-[1.25rem] bg-background p-6 text-foreground md:p-8">
          <h3 className="site-eyebrow text-muted">{MARKETING_COMPARE.afterLabel}</h3>
          <ul className="site-body mt-5 space-y-4 font-medium">
            {MARKETING_COMPARE.rows.map((row) => (
              <li key={row.after} className="flex gap-3">
                <CheckIcon className="site-pop mt-0.5 h-5 w-5 text-accent" />
                {row.after}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
