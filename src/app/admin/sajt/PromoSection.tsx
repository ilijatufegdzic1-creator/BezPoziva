"use client";

import { useState } from "react";
import {
  type SiteAdminData,
  uploadPromoImage,
  savePromo,
  deletePromo,
} from "@/app/admin/actions/site";
import {
  type Service,
  formatPrice,
  formatPromoUntil,
  isPromoUnexpired,
  parsePrice,
} from "@/lib/booking";
import { SaveButton } from "@/components/SaveButton";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { PROMO_IMAGE_SIZE } from "@/lib/theme";
import {
  PromoDealDraftEditor,
  dealWeekdaysLabel,
  type PromoDealDraft,
} from "./PromoDealDraftEditor";

type PendingDelete = { kind: "promo" };

const DELETE_MESSAGES: Record<PendingDelete["kind"], string> = {
  promo: "Ova promocija će biti obrisana.",
};

type PromoAppearance = Pick<
  SiteAdminData["appearance"],
  "promoUrl" | "promoText" | "promoDeals" | "promoExpiresOn" | "hasPromo"
>;

export function PromoSection({
  services,
  initial,
  onMessage,
}: {
  services: Service[];
  initial?: PromoAppearance | null;
  onMessage: (message: string) => void;
}) {
  const [editingPromo, setEditingPromo] = useState(false);
  const [promoUrl, setPromoUrl] = useState<string | null>(
    initial?.promoUrl ?? null,
  );
  const [promoText, setPromoText] = useState(initial?.promoText ?? "");
  const [promoFileName, setPromoFileName] = useState("");
  const [promoDeals, setPromoDeals] = useState<PromoDealDraft[]>(
    (initial?.promoDeals ?? []).map((deal) => ({
      key: deal.serviceId,
      serviceId: deal.serviceId,
      amount: parsePrice(deal.price).amount,
      weekdays: deal.weekdays ?? [],
    })),
  );
  const [promoExpiresOn, setPromoExpiresOn] = useState(
    initial?.promoExpiresOn ?? "",
  );
  const [promoHasContent, setPromoHasContent] = useState(
    initial?.hasPromo ?? false,
  );
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null,
  );

  const applyPromoAppearance = (appearance: {
    promoUrl: string | null;
    promoText: string;
    promoDeals: Array<{
      serviceId: string;
      price: string;
      weekdays?: number[];
    }>;
    promoExpiresOn: string | null;
    hasPromo: boolean;
  }) => {
    setPromoUrl(appearance.promoUrl);
    setPromoText(appearance.promoText);
    setPromoDeals(
      appearance.promoDeals.map((deal) => ({
        key: deal.serviceId,
        serviceId: deal.serviceId,
        amount: parsePrice(deal.price).amount,
        weekdays: deal.weekdays ?? [],
      })),
    );
    setPromoExpiresOn(appearance.promoExpiresOn ?? "");
    setPromoHasContent(appearance.hasPromo);
  };

  const handlePromoUpload = async (file: File | undefined) => {
    if (!file) return;
    setPromoFileName(file.name);
    const formData = new FormData();
    formData.append("file", file);
    const result = await uploadPromoImage(formData);
    if (!result.ok) {
      onMessage(result.error);
      return;
    }
    setPromoUrl(result.appearance.promoUrl);
    setPromoHasContent(result.appearance.hasPromo);
    onMessage("Slika sačuvana.");
  };

  const handleSavePromo = async () => {
    const result = await savePromo({
      text: promoText,
      expiresOn: promoExpiresOn,
      deals: promoDeals.map((deal) => ({
        serviceId: deal.serviceId,
        amount: deal.amount,
        weekdays: deal.weekdays,
      })),
    });
    if (!result.ok) {
      onMessage(result.error);
      return false;
    }
    applyPromoAppearance(result.appearance);
    setEditingPromo(false);
    onMessage("");
    return true;
  };

  const handleDeletePromo = async () => {
    const result = await deletePromo();
    if (!result.ok) {
      onMessage(result.error);
      return;
    }
    applyPromoAppearance(result.appearance);
    setPromoFileName("");
    setEditingPromo(false);
    setPendingDelete(null);
    onMessage("");
  };

  const handleConfirmPendingDelete = () => {
    if (!pendingDelete) return;
    return handleDeletePromo();
  };

  const promoStatusLabel = !promoHasContent
    ? null
    : !promoExpiresOn
      ? "Bez roka"
      : isPromoUnexpired(promoExpiresOn)
        ? "Aktivna"
        : "Istekla";

  const promoDealSummary = promoDeals
    .map((deal) => {
      const service = services.find((item) => item.id === deal.serviceId);
      if (!service || !deal.amount.trim()) return null;
      const currency = parsePrice(service.price).currency;
      return {
        id: deal.serviceId,
        name: service.name,
        originalPrice: service.price,
        price: formatPrice(deal.amount, currency),
        weekdaysLabel: dealWeekdaysLabel(deal.weekdays),
      };
    })
    .filter(
      (
        item,
      ): item is {
        id: string;
        name: string;
        originalPrice: string;
        price: string;
        weekdaysLabel: string;
      } => Boolean(item),
    );

  return (
    <>
      <div id="promocija" className="order-2 scroll-mt-24 lg:scroll-mt-6">
        <div className="relative rounded-2xl border border-accent-muted/20 bg-surface p-4">
          {promoHasContent ? (
            <div className="absolute right-4 top-4 z-10 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingPromo((open) => !open);
                }}
                className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
              >
                {editingPromo ? "Zatvori" : "Izmeni"}
              </button>
              <button
                type="button"
                onClick={() => setPendingDelete({ kind: "promo" })}
                className="rounded-lg border border-danger/40 px-3 py-1 text-sm transition hover:bg-danger/20"
              >
                Obriši
              </button>
            </div>
          ) : null}
          <div className={`mb-3 ${promoHasContent ? "pr-36" : ""}`}>
            <h2 className="text-lg font-semibold">Promocija</h2>
            <p className="mt-1 text-sm text-muted">
              Ponuda koja se prikazuje klijentima na sajtu.
            </p>
          </div>

          {!promoHasContent && !editingPromo ? (
            <>
              <p className="mb-3 text-sm text-muted">Nema promocije.</p>
              <button
                type="button"
                onClick={() => {
                  setEditingPromo(true);
                }}
                className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
              >
                Dodaj promociju
              </button>
            </>
          ) : null}

          {promoHasContent && !editingPromo ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                {promoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={promoUrl}
                    alt="Promocija"
                    className="h-12 w-12 shrink-0 rounded-lg border border-accent-muted/30 object-cover"
                  />
                ) : null}
                <div className="min-w-0 flex-1 space-y-2">
                  {promoStatusLabel ? (
                    <span className="inline-flex rounded-full border border-accent-muted/40 px-2.5 py-0.5 text-xs text-muted">
                      {promoStatusLabel}
                    </span>
                  ) : null}
                  {promoText ? (
                    <p className="whitespace-pre-wrap text-sm text-muted">
                      {promoText}
                    </p>
                  ) : null}
                </div>
              </div>
              {promoDealSummary.length > 0 ? (
                <ul className="grid gap-1.5">
                  {promoDealSummary.map((deal) => (
                    <li
                      key={deal.id}
                      className="rounded-xl border bg-surface border-accent-muted/20 px-3 py-2 text-sm"
                    >
                      <p className="font-medium">{deal.name}</p>
                      <p className="mt-1">
                        <span className="text-muted line-through">
                          {deal.originalPrice}
                        </span>
                        <span className="mx-2 text-muted">→</span>
                        <span className="font-medium">{deal.price}</span>
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {deal.weekdaysLabel}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
              {promoExpiresOn ? (
                <p className="text-xs text-muted">
                  Traje do {formatPromoUntil(promoExpiresOn)}
                </p>
              ) : null}
            </div>
          ) : null}

          {editingPromo ? (
            <div className="grid gap-3 rounded-xl border border-accent-muted/20 bg-background p-4">
              {promoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={promoUrl}
                  alt="Promocija"
                  className="mx-auto block h-auto w-auto max-h-72 max-w-full rounded-xl border border-accent-muted/20 object-contain"
                />
              ) : (
                <p className="text-sm text-muted">Nema slike promocije.</p>
              )}
              <div>
                <label className="inline-flex w-fit cursor-pointer items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition hover:bg-accent-hover">
                  Izaberite sliku
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/svg+xml"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      void handlePromoUpload(file);
                      event.target.value = "";
                    }}
                    className="sr-only"
                  />
                </label>
                <p className="mt-1 text-[11px] leading-snug text-muted">
                  Preporuka za telefon: {PROMO_IMAGE_SIZE}. Upload se čuva
                  odmah.
                </p>
              </div>
              {promoFileName ? (
                <p className="text-sm text-muted">{promoFileName}</p>
              ) : null}
              <label className="grid gap-1 text-sm">
                <span className="text-muted">Opis</span>
                <textarea
                  value={promoText}
                  onChange={(event) => setPromoText(event.target.value)}
                  placeholder="Opis promocije"
                  rows={4}
                  className="w-full rounded-xl border border-accent-muted/30 bg-background p-3 text-sm"
                />
              </label>
              <PromoDealDraftEditor
                services={services}
                deals={promoDeals}
                onAddDeal={(deal) => {
                  setPromoDeals((current) => [
                    ...current.filter((item) => item.serviceId),
                    deal,
                  ]);
                }}
                onRemoveDeal={(key) => {
                  setPromoDeals((current) =>
                    current.filter((item) => item.key !== key),
                  );
                }}
              />
              <label className="grid gap-1 text-sm">
                <span className="text-muted">Rok trajanja</span>
                <input
                  type="date"
                  value={promoExpiresOn}
                  onChange={(event) => setPromoExpiresOn(event.target.value)}
                  className="w-full rounded-xl border border-accent-muted/30 bg-background p-3"
                />
              </label>
              <p className="text-xs text-muted">
                Tekst, usluge i rok sačuvajte dugmetom ispod.
              </p>
              <SaveButton
                onClick={() => handleSavePromo()}
                className="w-fit rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
              />
            </div>
          ) : null}
        </div>
      </div>
      {pendingDelete ? (
        <ConfirmCancelModal
          message={DELETE_MESSAGES[pendingDelete.kind]}
          confirmLabel="Obriši"
          onConfirm={handleConfirmPendingDelete}
          onClose={() => setPendingDelete(null)}
        />
      ) : null}
    </>
  );
}
