"use client";

import { useState, type CSSProperties } from "react";
import { PhoneFrame } from "@/components/site/DeviceFrame";
import { MARKETING_FLOW, MARKETING_SAMPLE_REQUEST } from "@/lib/marketing";

/** `at` moves the start inside the scene, as a part of the scene's length. */
const scene = (index: number, at = 0) =>
  ({ "--scene": index, "--at": at }) as CSSProperties;

const TAP = "site-flow-tap absolute rounded-full border-2 border-accent bg-accent/30";
const SCREEN = "site-flow-late absolute inset-0 flex flex-col text-left";
const STACK = "grid [&>*]:col-start-1 [&>*]:row-start-1";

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

/** Scene 1, second half: the client picks the day and the time. */
function PickScreen() {
  const { pick, salon } = MARKETING_FLOW;
  return (
    <div style={scene(0)} className={`site-flow-pick site-flow-salon ${SCREEN} px-[1.2em] pt-[1.6em]`}>
      <div className="flex items-center">
        <span className="rounded-full border border-accent-muted/60 px-[1em] py-[0.4em] text-[0.8em]">
          {pick.back}
        </span>
        <span className="font-display ml-[1.8em] text-[0.8em] tracking-[0.28em]">{salon}</span>
      </div>
      <p className="font-display mt-[1.1em] text-[1.5em] font-bold leading-tight">{pick.title}</p>
      <p className="mt-[0.6em] text-[0.82em] leading-snug text-muted">{pick.summary}</p>
      <div className="-mr-[1.2em] mt-[0.9em] flex gap-[0.5em] overflow-hidden">
        {pick.days.map(([name, number]) => (
          <div
            key={number}
            className={`w-[4em] shrink-0 rounded-[1em] border py-[0.75em] text-center ${
              number === pick.day
                ? "border-surface bg-surface text-background"
                : "border-accent-muted/30 bg-on-accent/70"
            }`}
          >
            <p className="text-[0.65em] leading-tight">{name}</p>
            <p className="mt-[0.25em] text-[1.15em] font-semibold leading-tight">{number}</p>
            <p className="mt-[0.2em] text-[0.7em] leading-tight">{pick.month}</p>
          </div>
        ))}
      </div>
      <p className="font-display mt-[1.5em] text-[1.15em] font-bold leading-tight">
        {pick.slotsTitle}
      </p>
      <p className="mt-[0.3em] text-[0.82em] text-muted">{pick.date}</p>
      <div className="mt-[0.9em] grid grid-cols-3 gap-[0.5em]">
        {pick.slots.map((slot) => (
          <div key={slot} className="relative">
            <p
              style={slot === pick.slot ? scene(0) : undefined}
              className={`rounded-[0.65em] border border-accent-muted/30 bg-on-accent/70 py-[0.75em] text-center text-[0.9em] ${
                slot === pick.slot ? "site-flow-chosen" : ""
              }`}
            >
              {slot}
            </p>
            {slot === pick.slot ? (
              <span
                style={scene(0, 0.56)}
                className={`${TAP} left-1/2 top-1/2 -ml-[1.25em] -mt-[1.25em] h-[2.5em] w-[2.5em]`}
              />
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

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

/** Scene 4: the confirmation as the client reads it. */
function DoneScreen() {
  const { done, salon } = MARKETING_FLOW;
  return (
    <div style={scene(3)} className={`site-flow-done site-flow-salon ${SCREEN} px-[1.2em] pt-[1.6em]`}>
      <div className="flex items-center gap-[0.5em] text-[0.78em] text-muted">
        <span className="flex h-[2em] w-[2em] items-center justify-center rounded-full bg-foreground text-background">
          <MailIcon />
        </span>
        <span className="font-semibold text-foreground">{done.from}</span>
        <span className="ml-auto">{done.when}</span>
      </div>
      <div className="mt-[5.5em] flex flex-col items-center text-center">
        <span
          style={scene(3)}
          className="site-flow-pop flex h-[4.4em] w-[4.4em] items-center justify-center rounded-full bg-surface text-background"
        >
          <svg viewBox="0 0 24 24" className="h-[2.3em] w-[2.3em]" fill="none">
            <path d="m5.5 12.5 4.2 4.2L18.5 7.8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <p className="font-display mt-[1.1em] text-[0.8em] tracking-[0.28em]">{salon}</p>
        <p className="font-display mt-[0.35em] text-[1.5em] font-bold leading-tight">{done.title}</p>
      </div>
      <dl className="mt-[1.4em] space-y-[0.7em] rounded-[1em] border border-accent-muted/30 bg-on-accent/80 p-[1em] text-[0.92em] leading-snug">
        {done.rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[0.88em] text-muted">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-[1.2em] text-center text-[0.78em] text-muted underline underline-offset-[0.25em]">
        {done.manage}
      </p>
    </div>
  );
}

/**
 * One booking in four scenes, all on the phone's screen: the client picks the
 * services and the time, the request arrives in the owner's Telegram, the
 * owner confirms with a tap, the client reads the confirmation. The motion is
 * CSS only; this component exists for the pause button.
 */
export function HeroExplainer() {
  const [paused, setPaused] = useState(false);
  const { phones } = MARKETING_FLOW;

  return (
    <div data-paused={paused} className="site-flow mx-auto w-full max-w-[24rem] lg:max-w-[27rem]">
      <div className="relative pb-2">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-10 top-16 rounded-[2.5rem] bg-glow"
        />

        <div role="img" aria-label={MARKETING_FLOW.label} className="relative">
          <div aria-hidden="true" className="mx-auto w-[74%] max-w-[18rem]">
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
              sizes="(max-width: 48rem) 74vw, 290px"
            >
              <div className="site-flow-screens absolute inset-0">
                <span
                  style={scene(0, 0.14)}
                  className={`${TAP} bottom-[2.2%] left-1/2 -ml-[1.5em] h-[3em] w-[3em]`}
                />
                <PickScreen />
                <ChatScreen />
                <DoneScreen />
              </div>
            </PhoneFrame>
          </div>
        </div>

        <button
          type="button"
          aria-pressed={paused}
          aria-label={paused ? "Pusti animaciju" : "Pauziraj animaciju"}
          onClick={() => setPaused((value) => !value)}
          className="site-focus absolute left-1 top-[4.5rem] flex h-11 w-11 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-foreground/[0.08] hover:text-foreground motion-reduce:hidden"
        >
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden="true">
            {paused ? (
              <path d="M6.5 4.3v11.4c0 .6.7 1 1.2.6l8.4-5.7a.75.75 0 0 0 0-1.2L7.7 3.7c-.5-.4-1.2 0-1.2.6Z" />
            ) : (
              <path d="M6 4h2.5a.5.5 0 0 1 .5.5v11a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5v-11A.5.5 0 0 1 6 4Zm5.5 0H14a.5.5 0 0 1 .5.5v11a.5.5 0 0 1-.5.5h-2.5a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5Z" />
            )}
          </svg>
        </button>
      </div>

      <ol className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2.5 text-base">
        {MARKETING_FLOW.steps.map((step, index) => (
          <li key={step} className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              style={scene(index)}
              className="site-flow-step flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground/12 text-sm font-semibold"
            >
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}
