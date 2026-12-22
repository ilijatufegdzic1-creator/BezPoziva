import Image, { type StaticImageData } from "next/image";
import { PhoneScreen } from "@/components/site/DeviceFrame";
import { FlowPlayer } from "@/components/site/FlowPlayer";
import { TAP, scene } from "@/components/site/flow";
import { middle, place } from "@/components/site/play/place";
import css from "./move.module.css";
import blok from "./shots/blok.png";
import dno from "./shots/dno.png";
import pomeri from "./shots/pomeri.png";
import pomereno from "./shots/pomereno.png";
import raspored from "./shots/raspored.png";
import termin from "./shots/termin.png";

const LABEL =
  "Primer pomeranja termina: u rasporedu dana dodirnete termin i otvorite izmenu, prevučete ga sa 09:30 na 10:30 i potvrdite.";
const STEPS = ["Dodirnete termin", "Prevučete na novo vreme", "Potvrdite"] as const;

/** Where things are on the screenshots, in their pixels. */
const APPOINTMENT = { left: 492, top: 1277, width: 310, height: 125 };
const APPOINTMENT_MOVED = { left: 492, top: 1450, width: 310, height: 124 };
const EDIT = { left: 626, top: 724, width: 176, height: 172 };
const BLOCK = { left: 185, top: 916, width: 657, height: 162 };
const FOOTER = { left: 34, top: 1310, width: 832, height: 435 };
const CONFIRM = { left: 460, top: 1630, width: 380, height: 105 };

const SIZES = "(max-width: 48rem) 72vw, 290px";
const FINGER = `${TAP} -ml-[1.5em] -mt-[1.5em] h-[3em] w-[3em]`;

const Screen = ({ src, className }: { src: StaticImageData; className?: string }) => (
  <Image
    src={src}
    alt=""
    sizes={SIZES}
    className={`absolute inset-0 h-full w-full ${className ?? ""}`}
  />
);

/**
 * One appointment moved, on screenshots of the admin: a tap on the schedule
 * opens the appointment, it is dragged an hour later in the move window and
 * the schedule shows it there. The dragged block and the window's footer are
 * strips of five frames, one for each quarter of an hour.
 */
export function MoveExplainer() {
  return (
    <FlowPlayer
      label={LABEL}
      steps={STEPS}
      className="relative"
      buttonClassName="-left-4 -top-7 sm:left-0 sm:top-0"
    >
      <div aria-hidden="true" className="mx-auto w-[92%] max-w-[19rem] sm:ml-auto sm:mr-0 sm:w-[64%]">
        <PhoneScreen className="site-flow-phone">
          <div className="site-flow-screens absolute inset-0">
            <Screen src={raspored} />
            <span style={{ ...middle(APPOINTMENT), ...scene(0, 0.35) }} className={FINGER} />

            <div className={`site-anim site-flow-late absolute inset-0 ${css.moved}`}>
              <Screen src={pomereno} />
              <span
                style={place(APPOINTMENT_MOVED)}
                className={`site-anim absolute rounded-[0.5em] ${css.landed}`}
              />
            </div>

            <div className={`site-anim site-flow-late absolute inset-0 ${css.card}`}>
              <Screen src={termin} />
              <span style={{ ...middle(EDIT), ...scene(0, 0.84) }} className={FINGER} />
            </div>

            <div className={`site-anim site-flow-late absolute inset-0 ${css.window}`}>
              <Screen src={pomeri} />
              <div style={place(BLOCK)} className={`site-anim absolute ${css.drag}`}>
                <div className="h-full w-full overflow-hidden rounded-[0.5em]">
                  <Image src={blok} alt="" sizes={SIZES} className={`site-anim h-auto w-full ${css.frames}`} />
                </div>
                <span
                  className={`site-anim site-flow-late absolute left-1/2 top-1/2 -ml-[1.4em] -mt-[1.4em] h-[2.8em] w-[2.8em] rounded-full border-2 border-accent bg-accent/35 ${css.finger}`}
                />
              </div>
              <div style={place(FOOTER)} className="absolute overflow-hidden">
                <Image src={dno} alt="" sizes={SIZES} className={`site-anim h-auto w-full ${css.frames}`} />
              </div>
              <span style={{ ...middle(CONFIRM), ...scene(2, 0.06) }} className={FINGER} />
            </div>
          </div>
        </PhoneScreen>
      </div>
    </FlowPlayer>
  );
}
