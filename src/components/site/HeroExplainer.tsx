import Image from "next/image";
import { PhoneFrame } from "@/components/site/DeviceFrame";
import { FlowPlayer } from "@/components/site/FlowPlayer";
import { SCREEN, STACK, TAP, scene } from "@/components/site/flow";
import { middle } from "@/components/site/play/place";
import { SHOTS } from "@/components/site/shots";
import { MARKETING_FLOW, MARKETING_SAMPLE_REQUEST } from "@/lib/marketing";

const PlaneIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[1.1em] w-[1.1em]" fill="none">
    <path
      d="M20.5 4.5 3.8 11.2c-.7.3-.7 1.2 0 1.5l4.2 1.5 1.6 4.6c.2.7 1.1.8 1.5.2l2.2-2.9 4 3c.6.4 1.4.1 1.5-.6L21.6 5.5c.1-.8-.5-1.3-1.1-1Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="m8 14.2 9-6.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const MailIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[1.1em] w-[1.1em]" fill="none">
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="m4.5 7.5 7.5 5.5 7.5-5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const SIZES = "(max-width: 48rem) 74vw, 290px";
const FINGER = `${TAP} -ml-[1.5em] -mt-[1.5em] h-[3em] w-[3em]`;

/** Where the client taps, in pixels of the two screenshots. */
const NEXT = { left: 58, top: 1766, width: 785, height: 144 };
const SLOT = { left: 594, top: 1136, width: 248, height: 108 };

/** Scene 1, second half: the client picks the day and the time. */
const PickScreen = () => (
  <div style={scene(0)} className={`site-flow-pick ${SCREEN}`}>
    <Image src={SHOTS["klijent-termin"]} alt="" sizes={SIZES} className="h-full w-full" />
    <span style={{ ...middle(SLOT), ...scene(0, 0.56) }} className={FINGER} />
  </div>
);

const BUBBLE =
  "mr-[0.8em] rounded-[1em] rounded-bl-[0.3em] bg-on-accent px-[0.85em] py-[0.75em] shadow-[0_1px_2px_rgba(85,38,61,0.16)]";

const DayPill = ({ children }: { children: string }) => (
  <p className="mb-[0.8em] text-center">
    <span className="rounded-full bg-foreground/15 px-[0.9em] py-[0.25em] text-[0.7em] font-semibold">
      {children}
    </span>
  </p>
);

const MessageRows = ({ rows }: { rows: readonly (readonly [string, string])[] }) => (
  <dl className="mt-[0.5em] space-y-[0.12em] text-[0.92em] leading-snug">
    {rows.map(([label, value]) => (
      <div key={label}>
        <dt className="inline font-bold">{label}: </dt>
        <dd className="inline">{value}</dd>
      </div>
    ))}
  </dl>
);

/** Scenes 2 and 3: the request arrives in Telegram and the owner taps confirm. */
function ChatScreen() {
  const { chat } = MARKETING_FLOW;
  return (
    <div style={scene(1)} className={`site-flow-chat site-flow-chatbg ${SCREEN}`}>
      <div className="flex items-center gap-[0.6em] border-b border-accent-muted/25 bg-on-accent px-[0.9em] pb-[0.7em] pt-[1.5em]">
        <svg viewBox="0 0 20 20" className="h-[1.1em] w-[1.1em] text-muted" fill="none">
          <path d="M12.5 4.5 7 10l5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="flex h-[2.1em] w-[2.1em] items-center justify-center rounded-full bg-foreground text-background">
          <PlaneIcon />
        </span>
        <span>
          <span className="block text-[0.9em] font-semibold leading-tight">{chat.name}</span>
          <span className="block text-[0.7em] leading-tight text-muted">{chat.status}</span>
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-end px-[0.7em] pb-[0.8em]">
        <DayPill>{chat.earlier.day}</DayPill>
        <div className={`${BUBBLE} mb-[1em] opacity-70`}>
          <p className="text-[0.95em] font-bold leading-snug">{chat.confirmed}</p>
          <MessageRows rows={chat.earlier.rows} />
        </div>
        <div style={scene(1)} className="site-flow-msg">
          <DayPill>{chat.day}</DayPill>
          <div className={BUBBLE}>
            <p className={`${STACK} text-[0.95em] font-bold leading-snug`}>
              <span style={scene(2)} className="site-flow-swap-out">
                {MARKETING_SAMPLE_REQUEST.title}
              </span>
              <span style={scene(2)} className="site-flow-swap-in site-flow-late">
                {chat.confirmed}
              </span>
            </p>
            <MessageRows rows={MARKETING_SAMPLE_REQUEST.rows} />
          </div>
          <div
            style={scene(2)}
            className="site-flow-keys relative mr-[0.8em] mt-[0.35em] flex gap-[0.35em] text-[0.92em] font-semibold"
          >
            <span
              style={scene(2)}
              className="site-flow-press flex-1 rounded-[0.7em] bg-foreground/[0.16] py-[0.65em] text-center"
            >
              {chat.confirm}
            </span>
            <span className="flex-1 rounded-[0.7em] bg-foreground/[0.16] py-[0.65em] text-center">
              {chat.cancel}
            </span>
            <span
              style={scene(2, 0.2)}
              className={`${TAP} left-1/4 top-1/2 -ml-[1.5em] -mt-[1.5em] h-[3em] w-[3em]`}
            />
          </div>
        </div>
        <p className="mt-[0.9em] rounded-full bg-on-accent px-[1.1em] py-[0.6em] text-[0.78em] text-muted">
          {chat.input}
        </p>
      </div>
    </div>
  );
}

/** Scene 4: the confirmation as the client reads it, worded as in lib/notify.ts. */
function DoneScreen() {
  const { done, salon } = MARKETING_FLOW;
  const lines = (rows: readonly (readonly [string, string])[]) =>
    rows.map(([label, value]) => (
      <p key={label}>
        {label}: {value}
      </p>
    ));
  return (
    <div style={scene(3)} className={`site-flow-done ${SCREEN} bg-on-accent px-[1.2em] pt-[1.6em]`}>
      <p className="mt-[1.2em] text-[1.35em] font-semibold leading-tight">{done.subject}</p>
      <div className="mt-[1.1em] flex items-center gap-[0.7em] border-b border-accent-muted/30 pb-[1em]">
        <span
          style={scene(3)}
          className="site-flow-pop flex h-[2.5em] w-[2.5em] items-center justify-center rounded-full bg-surface text-background"
        >
          <MailIcon />
        </span>
        <span className="font-semibold">{salon}</span>
        <span className="ml-auto text-[0.85em] text-muted">{done.when}</span>
      </div>
      <div className="mt-[1.2em] space-y-[1em] leading-relaxed">
        <div>
          <p>{done.title}.</p>
          {lines(done.rows)}
        </div>
        <div>{lines(done.salonRows)}</div>
        <div>
          <p>{done.manage}</p>
          <p className="text-accent underline underline-offset-[0.2em]">{done.manageLink}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * One booking in four scenes, all on the phone's screen: the client picks the
 * services and the time, the request arrives in the owner's Telegram, the
 * owner confirms with a tap, the client reads the confirmation.
 */
export function HeroExplainer() {
  const { phones } = MARKETING_FLOW;

  return (
    <FlowPlayer
      label={MARKETING_FLOW.label}
      steps={MARKETING_FLOW.steps}
      className="mx-auto w-full max-w-[24rem] lg:max-w-[27rem]"
    >
      <div aria-hidden="true" className="pb-2">
        <div className="absolute inset-x-0 bottom-10 top-16 rounded-[2.5rem] bg-glow" />
        <div className="relative mx-auto w-[74%] max-w-[18rem]">
          <p className={`${STACK} mb-3 justify-items-center text-sm font-semibold`}>
            <span className="site-flow-client rounded-full bg-on-accent px-3.5 py-1 ring-1 ring-accent-muted/35">
              {phones.client}
            </span>
            <span
              style={scene(1)}
              className="site-flow-owner site-flow-late rounded-full bg-surface px-3.5 py-1 text-background"
            >
              {phones.owner}
            </span>
          </p>
          <PhoneFrame
            shot="klijent-usluge"
            alt=""
            eager
            className="site-flow-phone"
            sizes={SIZES}
          >
            <div className="site-flow-screens absolute inset-0">
              <span style={{ ...middle(NEXT), ...scene(0, 0.14) }} className={FINGER} />
              <PickScreen />
              <ChatScreen />
              <DoneScreen />
            </div>
          </PhoneFrame>
        </div>
      </div>
    </FlowPlayer>
  );
}
