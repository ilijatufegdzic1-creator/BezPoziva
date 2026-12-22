import Image, { type StaticImageData } from "next/image";
import { MiniPlay } from "@/components/site/play/MiniPlay";
import { APPEARANCE_PRESETS, type AppearancePresetId } from "@/lib/appearance-presets";
import css from "./looks.module.css";
import bordoSiroki from "./shots/bordo-siroki.png";
import bordoUski from "./shots/bordo-uski.png";
import zalfijaSiroki from "./shots/zalfija-siroki.png";
import zalfijaUski from "./shots/zalfija-uski.png";
import zlatniSiroki from "./shots/zlatni-siroki.png";
import zlatniUski from "./shots/zlatni-uski.png";

const LABEL =
  "Primer: početna strana istog salona u tri gotova izgleda, Bordo, Zlatni i Žalfija. Sa svakim se menjaju boje, font i slika.";

type Look = {
  id: AppearancePresetId;
  /** The salon's page on a phone and on a computer. */
  narrow: StaticImageData;
  wide: StaticImageData;
  name: string;
  /** How the page makes room for the next look; the last one stays. */
  leave?: { frame: string; page: string };
};

const LOOKS: readonly Look[] = [
  {
    id: "bordo",
    narrow: bordoUski,
    wide: bordoSiroki,
    name: css.firstName,
    leave: { frame: css.firstFrame, page: css.firstPage },
  },
  {
    id: "zlatni",
    narrow: zlatniUski,
    wide: zlatniSiroki,
    name: css.secondName,
    leave: { frame: css.secondFrame, page: css.secondPage },
  },
  {
    id: "zalfija",
    narrow: zalfijaUski,
    wide: zalfijaSiroki,
    name: `text-background ${css.lastName}`,
  },
];

const Page = ({ narrow, wide }: Look) => (
  <>
    <Image src={narrow} alt="" sizes="(max-width: 48rem) 210px, 320px" className="h-full w-full lg:hidden" />
    <Image src={wide} alt="" sizes="440px" className="hidden h-full w-full lg:block" />
  </>
);

/** Two looks are wiped off the salon's page, one after another; the third stays. */
export function Looks() {
  return (
    <MiniPlay label={LABEL} className={css.root}>
      <div className="flex flex-col gap-3 rounded-2xl bg-glow/70 p-4 lg:flex-row lg:gap-4">
        <div className="relative grid grid-cols-3 rounded-full bg-on-accent p-1 text-center text-sm lg:w-44 lg:shrink-0 lg:grid-cols-1 lg:grid-rows-3 lg:rounded-2xl lg:text-left lg:text-base">
          <span
            className={`site-anim absolute rounded-full bg-surface lg:rounded-xl ${css.marker}`}
          />
          {LOOKS.map(({ id, name }) => {
            const preset = APPEARANCE_PRESETS.find((item) => item.id === id)!;
            return (
              <span key={id} className={`site-anim relative py-1.5 lg:self-center lg:px-3 ${name}`}>
                <span className="font-semibold lg:flex lg:items-center lg:justify-between">
                  {preset.label}
                  <span className="hidden -space-x-1 lg:flex">
                    {[preset.background, preset.accent].map((color) => (
                      <span
                        key={color}
                        style={{ backgroundColor: color }}
                        className="h-4 w-4 rounded-full border border-accent-muted/60"
                      />
                    ))}
                  </span>
                </span>
                <span className="hidden text-xs opacity-80 lg:block">{preset.note}</span>
              </span>
            );
          })}
        </div>

        <div className="relative aspect-[860/880] overflow-hidden rounded-xl md:mx-auto md:w-60 lg:mx-0 lg:aspect-[1560/900] lg:w-auto lg:flex-1">
          {/* The first look lies on top. */}
          {LOOKS.toReversed().map((look) => (
            <div
              key={look.id}
              className={`absolute inset-0 overflow-hidden ${look.leave ? `site-anim ${look.leave.frame}` : ""}`}
            >
              <div className={`h-full ${look.leave ? `site-anim ${look.leave.page}` : ""}`}>
                <Page {...look} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </MiniPlay>
  );
}
