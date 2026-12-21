"use client";

import { Dialog } from "@/components/Dialog";
import { PendingLink } from "@/components/PendingLink";
import { type Service, displayPrice } from "@/lib/booking";

/** A window with the services that are not on the promotion yet. */
export function PromoServicePicker({
  services,
  hasAnyService,
  onPick,
  onClose,
}: {
  services: Service[];
  /** False when the salon has no services at all. */
  hasAnyService: boolean;
  onPick: (serviceId: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      onClose={onClose}
      labelledBy="promo-service-picker-title"
      closeOnBackdropClick
      className="animate-modal-panel flex max-h-[85dvh] w-full max-w-md flex-col rounded-3xl border border-accent-muted/30 bg-surface p-6 text-foreground shadow-2xl"
    >
      <h3 id="promo-service-picker-title" className="text-xl font-semibold">
        Koja usluga ide na popust?
      </h3>
      {services.length === 0 ? (
        <div className="mt-3 text-sm text-muted">
          {hasAnyService ? (
            <p>Sve usluge su već na ovoj promociji.</p>
          ) : (
            <>
              <p>Još nema nijedne usluge. Prvo dodajte usluge i cene.</p>
              <PendingLink
                href="/admin/usluge"
                className="mt-3 inline-flex rounded-full border border-accent-muted/40 px-4 py-2 text-foreground transition hover:border-accent"
              >
                Otvori usluge
              </PendingLink>
            </>
          )}
        </div>
      ) : (
        <ul className="mt-4 grid min-h-0 gap-2 overflow-y-auto overscroll-contain">
          {services.map((service) => (
            <li key={service.id}>
              <button
                type="button"
                onClick={() => onPick(service.id)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-accent-muted/30 bg-background px-3 py-3 text-left text-sm transition hover:border-accent"
              >
                <span className="min-w-0 font-medium">{service.name}</span>
                <span className="shrink-0 text-muted">{displayPrice(service.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={onClose}
        className="mt-5 w-full shrink-0 rounded-full border border-accent-muted/30 px-4 py-3 text-sm transition hover:border-accent"
      >
        Odustani
      </button>
    </Dialog>
  );
}
