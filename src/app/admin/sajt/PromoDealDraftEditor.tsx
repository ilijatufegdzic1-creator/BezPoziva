"use client";

import { useState } from "react";
import {
  type Service,
  formatPrice,
  formatPromoWeekdaysInstrumental,
  parsePrice,
} from "@/lib/booking";
import { PromoWeekdaysModal } from "@/components/PromoWeekdaysModal";
import { PromoServicePicker } from "./PromoServicePicker";

export type PromoDealDraft = {
  key: string;
  serviceId: string;
  amount: string;
  weekdays: number[];
};

export const newPromoDealDraft = (): PromoDealDraft => ({
  key:
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `deal-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  serviceId: "",
  amount: "",
  weekdays: [],
});

export const dealWeekdaysLabel = (weekdays: number[]) =>
  weekdays.length === 0
    ? "Svim danima"
    : formatPromoWeekdaysInstrumental(weekdays);

export function PromoDealDraftEditor({
  services,
  deals,
  onAddDeal,
  onRemoveDeal,
}: {
  services: Service[];
  deals: PromoDealDraft[];
  onAddDeal: (deal: PromoDealDraft) => void;
  onRemoveDeal: (key: string) => void;
}) {
  const [draftServiceId, setDraftServiceId] = useState("");
  const [draftAmount, setDraftAmount] = useState("");
  const [draftWeekdays, setDraftWeekdays] = useState<number[]>([]);
  const [draftWeekdayMode, setDraftWeekdayMode] = useState<"all" | "days">(
    "all",
  );
  const [weekdayModalOpen, setWeekdayModalOpen] = useState(false);

  const usedIds = new Set(
    deals.filter((item) => item.serviceId).map((item) => item.serviceId),
  );
  const availableServices = services.filter((item) => !usedIds.has(item.id));
  const draftService = services.find((item) => item.id === draftServiceId);
  const draftCurrency = draftService
    ? parsePrice(draftService.price).currency
    : "RSD";
  const canAdd = Boolean(draftServiceId) && draftAmount.trim().length > 0;

  const resetDraft = () => {
    setDraftServiceId("");
    setDraftAmount("");
    setDraftWeekdays([]);
    setDraftWeekdayMode("all");
  };

  return (
    <>
      <div className="grid gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <PromoServicePicker
            services={availableServices}
            value={draftServiceId}
            onChange={(serviceId) => {
              setDraftServiceId(serviceId);
              setDraftAmount("");
              setDraftWeekdays([]);
              setDraftWeekdayMode("all");
            }}
          />
          <button
            type="button"
            disabled={
              !canAdd ||
              (draftWeekdayMode === "days" && draftWeekdays.length === 0)
            }
            onClick={() => {
              if (!canAdd) return;
              if (draftWeekdayMode === "days" && draftWeekdays.length === 0) {
                return;
              }
              const draft = newPromoDealDraft();
              onAddDeal({
                ...draft,
                serviceId: draftServiceId,
                amount: draftAmount.trim(),
                weekdays: draftWeekdayMode === "all" ? [] : draftWeekdays,
              });
              resetDraft();
            }}
            className={`rounded-full px-5 py-3 text-sm font-medium transition ${
              canAdd &&
              !(draftWeekdayMode === "days" && draftWeekdays.length === 0)
                ? "bg-accent text-on-accent hover:bg-accent-hover"
                : "cursor-not-allowed border border-accent-muted/30 text-muted opacity-60"
            }`}
          >
            Dodaj
          </button>
        </div>
        {draftService ? (
          <div className="grid gap-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-1 text-sm">
                <span className="text-muted">Trenutna cena</span>
                <p className="px-1 py-3 text-muted">{draftService.price}</p>
              </div>
              <label className="grid gap-1 text-sm">
                <span className="text-muted">Nova cena</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draftAmount}
                    onChange={(event) => setDraftAmount(event.target.value)}
                    className="w-full rounded-xl border border-accent-muted/30 bg-background p-3"
                  />
                  <span className="shrink-0 text-muted">{draftCurrency}</span>
                </div>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftWeekdayMode("all");
                  setDraftWeekdays([]);
                }}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  draftWeekdayMode === "all"
                    ? "bg-accent text-on-accent"
                    : "border border-accent-muted/30 text-muted hover:border-accent"
                }`}
              >
                Svim danima
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftWeekdayMode("days");
                  setWeekdayModalOpen(true);
                }}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  draftWeekdayMode === "days"
                    ? "bg-accent text-on-accent"
                    : "border border-accent-muted/30 text-muted hover:border-accent"
                }`}
              >
                određenim danom
              </button>
            </div>
            {draftWeekdayMode === "days" ? (
              <p className="text-xs text-muted">
                {draftWeekdays.length === 0
                  ? "Izaberite bar jedan dan."
                  : dealWeekdaysLabel(draftWeekdays)}
              </p>
            ) : null}
          </div>
        ) : null}
        {deals.filter((deal) => deal.serviceId).length > 0 ? (
          <ul className="grid gap-2">
            {deals
              .filter((deal) => deal.serviceId)
              .map((deal) => {
                const service = services.find(
                  (item) => item.id === deal.serviceId,
                );
                if (!service) return null;
                const currency = parsePrice(service.price).currency;
                return (
                  <li
                    key={deal.key}
                    className="flex items-center justify-between gap-3 rounded-xl border bg-surface border-accent-muted/20 px-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{service.name}</p>
                      <p className="mt-1 text-sm">
                        <span className="text-muted line-through">
                          {service.price}
                        </span>
                        <span className="mx-2 text-muted">→</span>
                        <span className="font-medium">
                          {formatPrice(deal.amount, currency)}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {dealWeekdaysLabel(deal.weekdays)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Ukloni uslugu"
                      onClick={() => onRemoveDeal(deal.key)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-danger/40 text-sm text-danger transition hover:bg-danger/20"
                    >
                      X
                    </button>
                  </li>
                );
              })}
          </ul>
        ) : null}
      </div>
      {weekdayModalOpen ? (
        <PromoWeekdaysModal
          initialDays={draftWeekdays}
          onConfirm={(days) => {
            setDraftWeekdays(days);
            setDraftWeekdayMode("days");
            setWeekdayModalOpen(false);
          }}
          onClose={() => {
            setWeekdayModalOpen(false);
            if (draftWeekdays.length === 0) {
              setDraftWeekdayMode("all");
            }
          }}
        />
      ) : null}
    </>
  );
}
