"use client";

import Image from "next/image";
import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { GiftIcon, LoyaltyCard } from "@/components/LoyaltyCard";
import {
  type LoyaltySettings,
  loyaltyRuleLines,
  stampsWord,
} from "@/lib/loyalty";

/**
 * The salon's program and its promotion on the first booking step, each as
 * one short row, so the services start near the top of the screen. The (i)
 * opens the whole thing.
 */

const ROW_CLASS =
  "flex w-full items-center gap-3 rounded-2xl border border-accent-muted/30 bg-surface px-3.5 py-3 text-left transition hover:border-accent";

const PANEL_CLASS =
  "animate-modal-panel max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-accent-muted/30 bg-surface p-6 text-foreground shadow-2xl";

const CLOSE_CLASS =
  "mt-6 w-full rounded-full bg-accent px-4 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover";

function InfoIcon() {
  return (
    <span
      aria-hidden
      className="grid size-7 shrink-0 place-items-center rounded-full border border-accent-muted/50 text-accent-text"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="size-3.5"
      >
        <path d="M12 11v6" />
        <path d="M12 7h.01" />
      </svg>
    </span>
  );
}

const isUnoptimized = (url: string) =>
  url.startsWith("data:") || /\.svg(?:$|\?)/i.test(url);

export function LoyaltyRow({ settings }: { settings: LoyaltySettings }) {
  const [open, setOpen] = useState(false);
  const goal = settings.pointsGoal ?? 0;
  const reward = settings.reward.trim() || "Nagrada";
  const rule = loyaltyRuleLines(settings)[0] ?? "";

  return (
    <>
      <button
        type="button"
        data-press="soft"
        onClick={() => setOpen(true)}
        aria-label="Program lojalnosti, više o programu"
        className={ROW_CLASS}
      >
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-on-accent"
        >
          <GiftIcon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">
            {goal > 0
              ? `${goal} ${stampsWord(goal)} = ${reward}`
              : settings.title.trim() || "Program lojalnosti"}
          </span>
          {rule ? (
            <span className="block truncate text-xs text-muted">{rule}</span>
          ) : null}
        </span>
        <InfoIcon />
      </button>

      {open ? (
        <Dialog
          onClose={() => setOpen(false)}
          labelledBy="loyalty-info-title"
          closeOnBackdropClick
          className={PANEL_CLASS}
        >
          <h3 id="loyalty-info-title" className="text-xl font-semibold">
            Program lojalnosti
          </h3>
          <LoyaltyCard settings={settings} className="mt-4" />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className={CLOSE_CLASS}
          >
            Zatvori
          </button>
        </Dialog>
      ) : null}
    </>
  );
}

export function PromoRow({
  imageUrl,
  text,
}: {
  imageUrl: string | null;
  text: string;
}) {
  const [open, setOpen] = useState(false);
  const words = text.trim();

  // Words alone are short enough to stand in full; nothing is left to open.
  if (!imageUrl) {
    return words ? (
      <section className="rounded-2xl border border-accent-muted/30 bg-surface px-3.5 py-3">
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{words}</p>
      </section>
    ) : null;
  }

  return (
    <>
      <button
        type="button"
        data-press="soft"
        onClick={() => setOpen(true)}
        aria-label={words ? `Promocija: ${words}` : "Promocija, prikaži sliku"}
        className={ROW_CLASS}
      >
        <Image
          src={imageUrl}
          alt=""
          width={112}
          height={112}
          sizes="56px"
          unoptimized={isUnoptimized(imageUrl)}
          className="size-14 shrink-0 rounded-xl object-cover"
        />
        <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug">
          {words || "Promocija"}
        </span>
        <InfoIcon />
      </button>

      {open ? (
        <Dialog
          onClose={() => setOpen(false)}
          labelledBy="promo-info-title"
          closeOnBackdropClick
          className={PANEL_CLASS}
        >
          <h3 id="promo-info-title" className="text-xl font-semibold">
            Promocija
          </h3>
          <Image
            src={imageUrl}
            alt="Promocija"
            width={768}
            height={768}
            sizes="(max-width: 32rem) 100vw, 28rem"
            unoptimized={isUnoptimized(imageUrl)}
            className="mx-auto mt-4 block h-auto max-h-[55dvh] w-auto max-w-full rounded-xl object-contain"
          />
          {words ? (
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">
              {words}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className={CLOSE_CLASS}
          >
            Zatvori
          </button>
        </Dialog>
      ) : null}
    </>
  );
}
