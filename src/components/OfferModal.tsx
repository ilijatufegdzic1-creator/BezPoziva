"use client";

import Link, { useLinkStatus } from "next/link";
import { useEffect, useState } from "react";
import { ButtonSpinner } from "@/components/BusyButton";
import { Dialog } from "@/components/Dialog";
import {
  OFFER_ADMIN_LINK_LABEL,
  OFFER_CLIENT_LINK_LABEL,
  OFFER_DEMO_ADMIN_NOTE,
  OFFER_REQUEST_HREF,
  OFFER_REQUEST_LABEL,
  OFFER_SUBTITLE,
  OFFER_TITLE,
} from "@/lib/offer";

/**
 * The link's label, swapped for a spinner while the next page loads. A
 * router link reports that itself; a plain link (the demo's way in, a whole
 * new page) says so through `opening`, or the tap would seem to do nothing
 * until the admin appears.
 */
function SiteLinkLabel({
  label,
  opening = false,
}: {
  label: string;
  opening?: boolean;
}) {
  const { pending } = useLinkStatus();
  return pending || opening ? (
    <span className="inline-flex items-center justify-center gap-2">
      <ButtonSpinner />
      Otvaram…
    </span>
  ) : (
    label
  );
}

type OfferModalProps = {
  onClose: () => void;
  variant?: "public" | "admin";
};

export function OfferModal({ onClose, variant = "public" }: OfferModalProps) {
  const isAdmin = variant === "admin";
  const siteLink = isAdmin
    ? { href: "/", label: OFFER_CLIENT_LINK_LABEL }
    : // The demo's way in: it signs a visitor in as a guest and goes on to
      // the calendar; somebody already signed in is only sent on.
      { href: "/ulaz/demo", label: OFFER_ADMIN_LINK_LABEL };
  // The way in answers with a redirect and a cookie, so it is opened as a
  // page of its own, not through the router.
  const SiteLink = isAdmin ? Link : "a";
  const [opening, setOpening] = useState(false);
  // Coming back with the browser's Back button shows this page as it was
  // left; the spinner must not still be turning then.
  useEffect(() => {
    const reset = () => setOpening(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <Dialog
      onClose={onClose}
      labelledBy="offer-title"
      closeOnBackdropClick
      backdropClassName="animate-modal-backdrop fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
      className="animate-modal-panel w-full max-w-md rounded-2xl border border-accent-muted/30 bg-surface text-foreground shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
        <div className="min-w-0">
          <h3 id="offer-title" className="text-xl font-semibold leading-snug">
            {OFFER_TITLE}
          </h3>
          <p className="mt-2 text-sm text-muted">{OFFER_SUBTITLE}</p>
          {!isAdmin ? (
            <p className="mt-3 text-sm text-muted">{OFFER_DEMO_ADMIN_NOTE}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zatvori"
          className="rounded-full border border-accent-muted/40 px-2.5 py-1 text-sm text-muted transition hover:border-accent hover:text-accent-text"
        >
          X
        </button>
      </div>

      <div className="px-5 pb-5 pt-4">
        <SiteLink
          href={siteLink.href}
          onClick={isAdmin ? undefined : () => setOpening(true)}
          aria-busy={opening || undefined}
          className="block rounded-full bg-accent px-4 py-3 text-center text-sm font-medium text-on-accent transition hover:bg-accent-hover"
        >
          <SiteLinkLabel label={siteLink.label} opening={opening} />
        </SiteLink>
        <a
          href={OFFER_REQUEST_HREF}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 block rounded-full bg-[#F34E3D] px-4 py-3 text-center text-sm font-semibold text-[#FFF8EC] transition hover:bg-[#E04232]"
        >
          {OFFER_REQUEST_LABEL}
        </a>
      </div>
    </Dialog>
  );
}
