import type { CSSProperties } from "react";
import Image, { type StaticImageData } from "next/image";
import { PhoneScreen } from "@/components/site/DeviceFrame";
import { FlowPlayer } from "@/components/site/FlowPlayer";
import { TAP, scene } from "@/components/site/flow";
import { middle, place } from "@/components/site/play/place";
import { ReviewChat } from "./ReviewChat";
import css from "./stats.module.css";
import meni from "./shots/meni.png";
import sara from "./shots/sara.png";
import svi from "./shots/svi.png";

const LABEL =
  "Primer statistike: iz menija otvorite zaradu i broj termina za 7 dana, dodirnete ime zaposlene i vidite samo njene brojke, a uveče na telefon stiže pregled dana.";
const STEPS = ["Otvorite statistiku", "Izaberete zaposlenog", "Uveče stiže pregled"] as const;

/** Where things are on the screenshots, in their pixels. */
const MENU_ITEM = { left: 420, top: 1183, width: 449, height: 144 };
const CHIP = { left: 148, top: 311, width: 126, height: 80 };
const EARNINGS = { left: 29, top: 487, width: 411, height: 166 };
const VALUES = [
  { left: 65, top: 562, width: 339, height: 60 },
  { left: 496, top: 562, width: 339, height: 60 },
  { left: 65, top: 746, width: 339, height: 60 },
  { left: 496, top: 746, width: 339, height: 60 },
];
const CHART = { left: 55, top: 1056, width: 790, height: 270 };
const BASELINE = 1325;
const BAR_LEFT = [65, 177, 289, 401, 513, 625, 737];
const BAR_WIDTH = 98;
/** Heights of the seven bars, for the whole salon and for one employee. */
const BARS_ALL = [172, 213, 216, 102, 5, 145, 125];
const BARS_ONE = [139, 171, 216, 81, 5, 130, 139];

const SIZES = "(max-width: 48rem) 72vw, 290px";
const FINGER = `${TAP} -ml-[1.5em] -mt-[1.5em] h-[3em] w-[3em]`;

type Box = typeof CHART;

const Screen = ({ src }: { src: StaticImageData }) => (
  <Image src={src} alt="" sizes={SIZES} className="absolute inset-0 h-full w-full" />
);

/** A window onto one part of a screenshot, over the same part of the screen. */
function Part({
  src,
  box,
  className,
  style,
}: {
  src: StaticImageData;
  box: Box;
  className: string;
  style: CSSProperties;
}) {
  return (
    <div style={place(box)} className={`absolute overflow-hidden ${css.paper}`}>
      <div style={style} className={`site-anim absolute inset-0 ${className}`}>
        <Image
          src={src}
          alt=""
          sizes={SIZES}
          className="absolute max-w-none"
          style={{
            width: `${(src.width / box.width) * 100}%`,
            height: `${(src.height / box.height) * 100}%`,
            left: `${(-box.left / box.width) * 100}%`,
            top: `${(-box.top / box.height) * 100}%`,
          }}
        />
      </div>
    </div>
  );
}

/** The statistics page: its figures settle and its bars rise, as in the app. */
function Stats({ src, bars, at }: { src: StaticImageData; bars: number[]; at: number }) {
  return (
    <>
      <Screen src={src} />
      {VALUES.map((box, index) => (
        <Part
          key={`${box.left}-${box.top}`}
          src={src}
          box={box}
          className={css.value}
          style={scene(0, at + index * 0.03)}
        />
      ))}
      <Part src={src} box={CHART} className={css.chart} style={scene(0, at)} />
      {bars.map((height, index) => (
        <span
          key={BAR_LEFT[index]}
          style={{
            ...place({ left: BAR_LEFT[index], top: BASELINE - height, width: BAR_WIDTH, height }),
            ...scene(0, at + index * 0.02),
          }}
          className={`site-anim absolute rounded-t-[0.15em] ${css.bar} ${
            index === bars.length - 1 ? "bg-foreground" : css.past
          }`}
        />
      ))}
      <span
        style={{ ...place(EARNINGS), ...scene(0, at) }}
        className={`site-anim absolute rounded-[0.85em] ${css.look}`}
      />
    </>
  );
}

/**
 * The salon's figures on screenshots of the admin, and the message that sums
 * up the day. All three show the same Tuesday: the last bar for the salon and
 * for the employee are the two amounts the message names.
 */
export function StatsExplainer() {
  return (
    <FlowPlayer
      label={LABEL}
      steps={STEPS}
      className="relative"
      buttonClassName="-left-4 -top-7 sm:left-0 sm:top-0"
    >
      <div aria-hidden="true" className="mx-auto w-[92%] max-w-[19rem]">
        <PhoneScreen className="site-flow-phone">
          <div className="site-flow-screens absolute inset-0">
            <Stats src={svi} bars={BARS_ALL} at={0} />
            <span style={{ ...middle(CHIP), ...scene(1, 0.1) }} className={FINGER} />

            <div className={`site-anim site-flow-late absolute inset-0 ${css.one}`}>
              <Stats src={sara} bars={BARS_ONE} at={0.93} />
            </div>

            <div className={`site-anim site-flow-late absolute inset-0 ${css.menu}`}>
              <Screen src={meni} />
              <span style={{ ...middle(MENU_ITEM), ...scene(0, 0.12) }} className={FINGER} />
            </div>

            <ReviewChat />
          </div>
        </PhoneScreen>
      </div>
    </FlowPlayer>
  );
}
