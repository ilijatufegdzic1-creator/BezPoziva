"use client";

import { useState } from "react";
import { AccentSwitch } from "@/components/AccentSwitch";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import type { Service } from "@/lib/booking";
import { PromoCard } from "./PromoCard";
import {
  type SavedPromo,
  OPEN_ENDED_TEXT,
  promoStatus,
  remainingText,
  rowsFromSaved,
} from "./promo-model";

const DELETE_MESSAGE = "Ova promocija će biti obrisana.";

/** Says in words whether clients get the promotion right now. */
function PromoStatusCard({
  expiresOn,
  today,
  paused,
  onPausedChange,
}: {
  expiresOn: string;
  today: string;
  paused: boolean;
  onPausedChange: (paused: boolean) => void;
}) {
  const status = promoStatus(expiresOn, today);
  const toggle = (
    <AccentSwitch
      checked={!paused}
      label="Prikazuj promociju klijentima"
      onChange={(shown) => onPausedChange(!shown)}
    />
  );

  if (paused) {
    return (
      <section
        aria-label="Stanje promocije"
        className="flex items-start gap-3 rounded-2xl border border-accent-muted/30 bg-surface p-4"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold">Promocija je isključena</p>
          <p className="mt-0.5 text-sm text-muted">
            Sačuvana je, ali je klijenti ne vide i cene su redovne. Uključite
            je kad želite da ponovo važi.
          </p>
        </div>
        {toggle}
      </section>
    );
  }

  if (status.kind === "expired") {
    return (
      <section
        aria-label="Stanje promocije"
        className="rounded-2xl border border-danger/30 bg-danger-tint p-4"
      >
        <p className="text-[17px] font-semibold text-danger">
          Promocija je istekla {status.until}
        </p>
        <p className="mt-0.5 text-sm">
          Klijenti je više ne vide na sajtu. Produžite rok da je ponovo vide.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Stanje promocije"
      className="flex items-start gap-3 rounded-2xl border border-success/30 bg-success-tint p-4"
    >
      <div className="min-w-0 flex-1">
        <p className="text-[17px] font-semibold text-success">
          Promocija je aktivna
        </p>
        <p className="mt-0.5 text-sm">
          {status.kind === "open" ? OPEN_ENDED_TEXT : remainingText(status)}
        </p>
      </div>
      {toggle}
    </section>
  );
}

export function PromoOverview({
  saved,
  services,
  today,
  hasDraft,
  onEdit,
  onDiscardDraft,
  onDelete,
  onPausedChange,
}: {
  saved: SavedPromo;
  services: Service[];
  today: string;
  /** Changes were started in the editor and not saved. */
  hasDraft: boolean;
  onEdit: () => void;
  onDiscardDraft: () => void;
  onDelete: () => Promise<void>;
  onPausedChange: (paused: boolean) => void;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  return (
    <div className="grid max-w-2xl gap-4">
      {hasDraft ? (
        <section
          aria-label="Nesačuvane izmene"
          className="settle-in rounded-2xl border border-accent/50 bg-accent-tint p-4"
        >
          <p className="font-medium">Imate izmene koje nisu sačuvane.</p>
          <p className="mt-0.5 text-sm text-muted">
            {saved.hasContent
              ? "Klijenti i dalje vide promociju kakva je ispod."
              : "Promocija još nije sačuvana, pa je klijenti ne vide."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onEdit}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent transition hover:bg-accent-hover"
            >
              Nastavi izmenu
            </button>
            <button
              type="button"
              onClick={onDiscardDraft}
              className="rounded-full border border-accent-muted/40 px-5 py-2.5 text-sm transition hover:border-accent"
            >
              Odbaci izmene
            </button>
          </div>
        </section>
      ) : null}

      {saved.hasContent ? (
        <>
          <PromoStatusCard
            expiresOn={saved.expiresOn}
            today={today}
            paused={saved.paused}
            onPausedChange={onPausedChange}
          />
          <PromoCard
            imageUrl={saved.imageUrl}
            text={saved.text}
            rows={rowsFromSaved(saved.deals, services)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onEdit}
              className="flex-[2] rounded-full bg-accent px-6 py-3.5 font-semibold text-on-accent transition hover:bg-accent-hover"
            >
              Izmeni
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="flex-1 rounded-full border border-danger/40 px-4 py-3.5 text-danger transition hover:bg-danger/15"
            >
              Obriši
            </button>
          </div>
        </>
      ) : hasDraft ? null : (
        <section className="rounded-2xl border border-dashed border-accent-muted/40 px-5 py-8 text-center">
          <h2 className="text-lg font-semibold">Nema promocije</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
            Spustite cenu neke usluge na nekoliko dana, dodajte sliku ili
            poruku, i klijenti će ponudu videti na sajtu čim je sačuvate.
          </p>
          <button
            type="button"
            onClick={onEdit}
            className="mt-5 rounded-full bg-accent px-6 py-3.5 font-semibold text-on-accent transition hover:bg-accent-hover"
          >
            Dodaj promociju
          </button>
        </section>
      )}

      {confirmingDelete ? (
        <ConfirmCancelModal
          message={DELETE_MESSAGE}
          confirmLabel="Obriši"
          onConfirm={async () => {
            await onDelete();
            setConfirmingDelete(false);
          }}
          onClose={() => setConfirmingDelete(false)}
        />
      ) : null}
    </div>
  );
}
