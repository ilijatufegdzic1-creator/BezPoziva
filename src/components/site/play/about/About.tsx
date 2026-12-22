import Image from "next/image";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import { SHOTS } from "@/components/site/shots";
import css from "./about.module.css";

const LABEL =
  "Primer stranice O nama: galerija salona, zatim tim sa fotografijama, pa radno vreme, telefon i adresa.";

/** The whole page of the demo salon, behind a window it scrolls in. */
const Page = ({ sizes }: { sizes: string }) => (
  <div data-play-fade className={`site-anim ${css.page}`}>
    <Image src={SHOTS["o-nama"]} alt="" sizes={sizes} className="block h-auto w-full" />
  </div>
);

/** The salon's page scrolls from the gallery to the team and the opening hours. */
export function About() {
  return (
    <MiniPlay label={LABEL} fill className={css.root}>
      {/* On a phone the page fills the card; from md up it is on a phone's screen. */}
      <div
        className={`mx-5 min-h-56 grow overflow-hidden rounded-t-2xl border border-b-0 border-accent-muted/45 bg-background md:hidden ${css.window}`}
      >
        <Page sizes="74vw" />
      </div>
      <div className="hidden grow items-end justify-center px-6 md:flex">
        <div className="site-phone site-phone-peek w-[72%] max-w-[17rem]">
          <div className={`aspect-[900/720] overflow-hidden rounded-[inherit] bg-background ${css.window}`}>
            <Page sizes="260px" />
          </div>
        </div>
      </div>
    </MiniPlay>
  );
}
