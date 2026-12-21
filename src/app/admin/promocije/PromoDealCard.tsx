"use client";

import { type Service, displayPrice, parsePrice } from "@/lib/booking";
import {
  type PromoDealDraft,
  priceIsNotLower,
  weekdaysLabel,
  weekdaysShortLabel,
} from "./promo-model";

export const promoPriceInputId = (serviceId: string) =>
  `promo-price-${serviceId}`;

const PILL = "rounded-full px-3.5 py-2 text-[13px] transition";
const PILL_ON = "bg-accent font-semibold text-on-accent";
const PILL_OFF =
  "border border-accent-muted/40 text-foreground hover:border-accent";

/** One service on the promotion: its new price and the days it holds. */
export function PromoDealCard({
  service,
  deal,
  showMissingPrice,
  onAmountChange,
  onAllDays,
  onChooseDays,
  onRemove,
}: {
  service: Service;
  deal: PromoDealDraft;
  /** Mark the price field when it was left empty. */
  showMissingPrice: boolean;
  onAmountChange: (amount: string) => void;
  onAllDays: () => void;
  onChooseDays: () => void;
  onRemove: () => void;
}) {
  const inputId = promoPriceInputId(service.id);
  const noteId = `${inputId}-note`;
  const currency = parsePrice(service.price).currency;
  const allDays = deal.weekdays.length === 0;
  const missing = showMissingPrice && !deal.amount.trim();
  const notLower = !missing && priceIsNotLower(deal, service);

  return (
    <li className="settle-in grid gap-3 rounded-2xl border border-accent-muted/25 bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="min-w-0 text-base font-semibold">{service.name}</h3>
        <button
          type="button"
          aria-label={`Ukloni ${service.name}`}
          onClick={onRemove}
          className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl leading-none text-muted transition hover:bg-danger/15 hover:text-danger"
        >
          <span aria-hidden>×</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="min-w-0">
          <p className="mb-1 text-xs text-muted">Trenutna cena</p>
          <p className="truncate rounded-xl border border-accent-muted/20 px-3 py-3 text-muted">
            {displayPrice(service.price)}
          </p>
        </div>
        <div className="min-w-0">
          <label htmlFor={inputId} className="mb-1 block text-xs text-muted">
            Nova cena
          </label>
          <div
            className={`flex items-center gap-2 rounded-xl border bg-background px-3 transition focus-within:border-accent focus-within:ring-1 focus-within:ring-accent ${
              missing ? "border-danger" : "border-accent-muted/60"
            }`}
          >
            <input
              id={inputId}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={deal.amount}
              onChange={(event) => onAmountChange(event.target.value)}
              aria-invalid={missing}
              aria-describedby={missing || notLower ? noteId : undefined}
              className="w-full min-w-0 bg-transparent py-3 font-semibold outline-none"
            />
            <span className="shrink-0 text-sm text-muted">{currency}</span>
          </div>
        </div>
      </div>

      {missing ? (
        <p id={noteId} className="text-xs text-danger">
          Unesite novu cenu.
        </p>
      ) : notLower ? (
        <p id={noteId} className="text-xs text-muted">
          Nova cena nije niža od trenutne.
        </p>
      ) : null}

      <div
        role="group"
        aria-label={`Kojim danima važi cena za ${service.name}`}
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          aria-pressed={allDays}
          onClick={onAllDays}
          className={`${PILL} ${allDays ? PILL_ON : PILL_OFF}`}
        >
          Svim danima
        </button>
        <button
          type="button"
          aria-pressed={!allDays}
          aria-label={
            allDays
              ? undefined
              : `Određenim danima: ${weekdaysLabel(deal.weekdays)}. Izmeni dane`
          }
          onClick={onChooseDays}
          className={`${PILL} ${allDays ? PILL_OFF : PILL_ON}`}
        >
          {allDays ? "Određenim danima" : weekdaysShortLabel(deal.weekdays)}
        </button>
      </div>
    </li>
  );
}
