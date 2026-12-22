import { MiniPlay } from "@/components/site/play/MiniPlay";
import css from "./staff-page.module.css";

const LABEL =
  "Primer: Mila iz salona otvara svoj lični link i odmah vidi svoj dan: četiri termina i ko je sledeći.";

/** An employee of the demo salon and what their page shows. */
const NAME = "Mila";
const LINK = "mojsalon.rs/tim/k7Rw…";
const TABS = ["Danas", "Raspored", "Tim", "Ja"] as const;

/** The employee's page grows out of the link the owner has sent. */
export function StaffPage() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="grid gap-3 rounded-2xl bg-glow/70 p-4 xl:grid-cols-[11.5rem_minmax(0,1fr)] xl:items-center xl:gap-5">
        <div className="rounded-xl rounded-bl-sm bg-on-accent px-3 py-2.5 text-sm">
          <p className="mb-1.5 hidden xl:block">{NAME}, ovo je tvoj link za raspored. Ne prosleđuj ga dalje.</p>
          <p className="relative whitespace-nowrap font-semibold text-accent">
            {LINK}
            <span
              className={`site-anim absolute left-1/2 top-1/2 -ml-5 -mt-5 h-10 w-10 rounded-full border-2 border-accent bg-accent/30 opacity-0 ${css.tap}`}
            />
          </p>
        </div>

        <div className="relative">
          <span className="absolute inset-0.5 rounded-xl border border-dashed border-accent-muted" />
          <div className={`site-anim relative rounded-xl bg-on-accent p-3 ${css.page}`}>
            <p className="text-center text-sm">
              <span className="font-semibold">{NAME}</span> · 4 termina
            </p>
            <div className="mt-2 rounded-xl border border-accent-muted bg-accent-muted/15 px-3 py-2">
              <p className="text-xs font-medium">Sledeći · 17:00–17:45</p>
              <p className="mt-0.5 text-base font-semibold">Iva Božić</p>
              <p className="text-sm text-muted">Laminacija trepavica</p>
            </div>
            <div className="mt-2 grid grid-cols-[1fr_1.35fr_0.8fr_0.7fr] text-center text-xs text-muted">
              {TABS.map((tab, index) => (
                <span
                  key={tab}
                  className={`py-1.5 ${index === 0 ? "rounded-lg bg-accent-muted/25 font-medium text-foreground" : ""}`}
                >
                  {tab}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </MiniPlay>
  );
}
