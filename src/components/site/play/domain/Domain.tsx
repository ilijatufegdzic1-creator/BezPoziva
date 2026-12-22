import Image from "next/image";
import salonPage from "@/components/site/play/looks/shots/bordo-siroki.png";
import salonPhone from "@/components/site/play/looks/shots/bordo-uski.png";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import css from "./domain.module.css";

const LABEL = "Primer: u pregledač se upiše mojsalon.rs i otvori se sajt salona.";

/** The salon's own address is typed and its site opens. */
export function Domain() {
  return (
    <MiniPlay label={LABEL} fill className={css.root}>
      <div className="mx-5 flex grow flex-col overflow-hidden rounded-t-2xl border border-b-0 border-accent-muted/45 bg-on-accent md:mx-7">
        <div className="flex justify-center bg-surface px-4 py-2.5">
          <span className="flex items-center gap-2 rounded-full bg-background/15 px-5 py-1.5 text-base font-medium text-background">
            <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none">
              <rect x="4" y="9" width="12" height="8" rx="2" stroke="currentColor" strokeWidth="1.6" />
              <path d="M7 9V6.5a3 3 0 0 1 6 0V9" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            <span data-play-fade>
              <span className={`site-anim inline-block ${css.address}`}>mojsalon.rs</span>
            </span>
          </span>
        </div>
        <div data-play-fade className="flex grow flex-col">
          <div className={`site-anim flex grow flex-col ${css.page}`}>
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
        </div>
      </div>
    </MiniPlay>
  );
}
