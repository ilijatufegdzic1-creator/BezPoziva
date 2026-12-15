"use client";

import { useState, type CSSProperties } from "react";
import { PhoneFrame } from "@/components/site/DeviceFrame";
import { MessageCard } from "@/components/site/MessageCard";
import { MARKETING_FLOW, MARKETING_SAMPLE_REQUEST } from "@/lib/marketing";

const scene = (index: number) => ({ "--scene": index }) as CSSProperties;

const CARD = "absolute bottom-0 left-0 max-w-[15.5rem]";

/**
 * One booking in four scenes: the client books, the owner gets the message,
 * confirms with a tap, the client gets the email. The motion is CSS only; this
 * component exists for the pause button.
 */
export function HeroExplainer() {
  const [paused, setPaused] = useState(false);
  const { pending, email } = MARKETING_FLOW;

  return (
    <div data-paused={paused} className="mx-auto w-full max-w-[24rem] lg:max-w-[27rem]">
      <div className="relative pb-8">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-14 top-14 rounded-[2.5rem] bg-glow"
        />

        <div role="img" aria-label={MARKETING_FLOW.label}>
          <div className="relative flex justify-end pr-5 sm:pr-8" aria-hidden="true">
            <div className="relative w-[62%] max-w-[18rem]">
              <PhoneFrame
                shot="klijent-usluge"
                alt=""
                eager
                sizes="(max-width: 48rem) 62vw, 290px"
              />
              <span
                style={scene(0)}
                className="site-flow-tap absolute bottom-[4.5%] left-1/2 -ml-5 h-10 w-10 rounded-full border-2 border-on-accent bg-on-accent/40"
              />
            </div>
          </div>

          <div aria-hidden="true">
            <MessageCard
              channel="telegram"
              title={MARKETING_SAMPLE_REQUEST.title}
              rows={MARKETING_SAMPLE_REQUEST.rows}
              className={`site-flow-card ${CARD}`}
              style={scene(1)}
            />

            <div
              style={scene(2)}
              className={`site-flow-card site-flow-late site-on-dark rounded-[1.25rem] bg-surface p-4 text-left text-background shadow-[0_18px_40px_-18px_rgba(85,38,61,0.7)] ${CARD} w-full`}
            >
              <p className="text-sm font-semibold uppercase tracking-[0.08em] text-accent-muted">
                {pending.label}
              </p>
              <p className="mt-2 text-[0.9375rem] font-semibold leading-snug">
                {pending.time} · {pending.service}
              </p>
              <p className="mt-1 text-[0.9375rem] leading-snug text-background/80">
                {pending.client}
              </p>
              <div className="relative mt-3 flex gap-2 text-[0.9375rem] font-semibold">
                <span
                  style={scene(2)}
                  className="site-flow-confirm rounded-full border border-background/45 px-4 py-1.5"
                >
                  {pending.confirm}
                </span>
                <span className="rounded-full border border-background/25 px-4 py-1.5 text-background/75">
                  {pending.cancel}
                </span>
                <span
                  style={scene(2)}
                  className="site-flow-tap absolute -top-1 left-6 h-10 w-10 rounded-full border-2 border-on-accent bg-on-accent/40"
                />
              </div>
            </div>

            <MessageCard
              channel="email"
              title={email.title}
              rows={email.rows}
              className={`site-flow-card site-flow-late ${CARD}`}
              style={scene(3)}
            />
          </div>
        </div>

        <button
          type="button"
          aria-pressed={paused}
          aria-label={paused ? "Pusti animaciju" : "Pauziraj animaciju"}
          onClick={() => setPaused((value) => !value)}
          className="site-focus absolute left-3 top-[4.25rem] flex h-11 w-11 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-foreground/[0.08] hover:text-foreground motion-reduce:hidden"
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
