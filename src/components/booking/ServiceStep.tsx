"use client";

import Image from "next/image";
import {
  type PromoDeal,
  type Service,
  detailsPreview,
  discountLabel,
  promoPriceFor,
  selectedUslugaLabel,
} from "@/lib/booking";
import type { LoyaltySettings } from "@/lib/loyalty";
import { LoyaltyCard } from "@/components/LoyaltyCard";
import { SalonContactInfo } from "@/components/SalonContactInfo";
import { ServicePrice } from "@/components/ServicePrice";

type ServiceStepProps = {
  loyalty?: LoyaltySettings | null;
  hasPromo: boolean;
  promoUrl?: string | null;
  promoText?: string;
  showCategoryChips: boolean;
  categoryKeys: string[];
  activeCategory: string;
  /** Types that hold at least one chosen service. */
  selectedCategories?: string[];
  allowMultiService: boolean;
  listedServices: Service[];
  employeesCount: number;
  activeSelectedIds: string[];
  promoActive: boolean;
  promoDeals: PromoDeal[];
  comboError: string;
  /** Not an error: what choosing an employee just changed. */
  notice?: string;
  selectedTotals: { current: string; original: string | null };
  contactPhone?: string;
  address?: string;
  onSelectCategory: (key: string) => void;
  onToggleService: (id: string) => void;
  onOpenDetails: (service: Service) => void;
  onContinue: () => void;
};

export function ServiceStep({
  loyalty = null,
  hasPromo,
  promoUrl = null,
  promoText = "",
  showCategoryChips,
  categoryKeys,
  activeCategory,
  selectedCategories = [],
  allowMultiService,
  listedServices,
  employeesCount,
  activeSelectedIds,
  promoActive,
  promoDeals,
  comboError,
  notice = "",
  selectedTotals,
  contactPhone = "",
  address = "",
  onSelectCategory,
  onToggleService,
  onOpenDetails,
  onContinue,
}: ServiceStepProps) {
  return (
    <>
      <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto pb-3">
        {loyalty ? (
          <LoyaltyCard
            settings={loyalty}
            className="rounded-3xl border border-accent-muted/30 bg-surface p-5"
          />
        ) : null}
        {hasPromo ? (
          <section className="overflow-hidden rounded-3xl border border-accent-muted/30 bg-surface">
            {promoUrl ? (
              <Image
                src={promoUrl}
                alt="Promocija"
                width={768}
                height={768}
                sizes="(max-width: 32rem) 100vw, 32rem"
                unoptimized={
                  promoUrl.startsWith("data:") || /\.svg(?:$|\?)/i.test(promoUrl)
                }
                className="mx-auto block h-auto w-auto max-h-[min(52dvh,24rem)] max-w-full object-contain"
              />
            ) : null}
            {promoText ? (
              <p className="whitespace-pre-wrap p-5 text-sm leading-relaxed text-foreground">
                {promoText}
              </p>
            ) : null}
          </section>
        ) : null}

        <section>
          {showCategoryChips ? (
            <div className="-mx-1 mb-4 flex min-w-0 gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-1 pb-3 touch-pan-x [scrollbar-width:thin]">
              {categoryKeys.map((key) => {
                const selected = key === activeCategory;
                // A dot on a type that holds a chosen service, so a choice
                // made under another type is not forgotten.
                const holdsChoice = selectedCategories.includes(key);
                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => onSelectCategory(key)}
                    aria-label={holdsChoice ? `${key}, izabrano` : undefined}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm transition ${
                      selected
                        ? "border-accent bg-accent text-on-accent"
                        : "border-accent-muted/30 bg-surface text-muted hover:border-accent hover:text-accent-text"
                    }`}
                  >
                    {key}
                    {holdsChoice ? (
                      <span
                        aria-hidden
                        className={`pop-in size-1.5 rounded-full ${
                          selected ? "bg-on-accent" : "bg-accent"
                        }`}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <h2 className="mb-3 text-xl font-semibold">
              {allowMultiService ? "Izaberite usluge" : "Izaberite uslugu"}
            </h2>
          )}

          {listedServices.length === 0 ? (
            <p className="rounded-xl border border-accent-muted/20 bg-surface p-3 text-sm text-muted">
              {employeesCount === 0
                ? "Dodajte zaposlenog u adminu da bi rezervacija radila."
                : showCategoryChips
                  ? "Nema usluga za izabrani tip."
                  : "Nema usluga za rezervaciju."}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {listedServices.map((item) => {
                const checked = activeSelectedIds.includes(item.id);
                const price = promoPriceFor(item, {
                  active: promoActive,
                  deals: promoDeals,
                  dateKey: undefined,
                });
                const sale = discountLabel(price.current, price.original);
                const preview = detailsPreview(item.details);
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border px-3 py-3 transition ${
                      checked
                        ? "border-accent bg-accent-tint"
                        : "border-accent-muted/20 bg-surface"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleService(item.id)}
                      className="flex w-full items-start gap-3 text-left"
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          checked
                            ? "border-accent bg-accent text-on-accent"
                            : "border-accent-muted/50"
                        }`}
                        aria-hidden
                      >
                        {checked ? (
                          allowMultiService ? (
                            <span className="pop-in text-[11px] font-bold leading-none">
                              ✓
                            </span>
                          ) : (
                            <span className="pop-in h-2 w-2 rounded-full bg-on-accent" />
                          )
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-3">
                          <span className="truncate font-medium">
                            {item.name}
                          </span>
                          <ServicePrice
                            current={price.current}
                            original={price.original}
                            className="shrink-0 text-sm text-accent-text"
                          />
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                          <span>{item.duration} min</span>
                          {sale ? (
                            <span className="rounded-full border border-accent-muted/40 px-2 py-0.5 text-[11px] text-accent-text">
                              {sale}
                            </span>
                          ) : null}
                        </span>
                        {preview ? (
                          <span className="mt-1 block truncate text-xs text-muted">
                            {preview}
                          </span>
                        ) : null}
                      </span>
                    </button>
                    {item.details.trim() ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpenDetails(item);
                        }}
                        className="mt-2 ml-8 text-xs font-medium text-accent-text underline-offset-2 hover:underline"
                      >
                        Detaljnije
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <SalonContactInfo contactPhone={contactPhone} address={address} />
      </div>

      {comboError ? (
        <p
          key={comboError}
          className="settle-in mb-3 shrink-0 rounded-xl border border-danger/30 bg-danger-tint p-3 text-sm"
        >
          {comboError}
        </p>
      ) : null}

      {notice && !comboError ? (
        <p
          key={notice}
          role="status"
          className="settle-in mb-3 shrink-0 rounded-xl border border-accent-muted/30 bg-surface p-3 text-sm"
        >
          {notice}
        </p>
      ) : null}

      <div className="shrink-0 border-t border-accent-muted/20 pt-2">
        {allowMultiService ? (
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">
              {selectedUslugaLabel(activeSelectedIds.length)}
            </p>
            {activeSelectedIds.length > 0 ? (
              // Keyed by the total, so a changed sum pops in.
              <span
                key={selectedTotals.current}
                className="offer-price-pop inline-block origin-right"
              >
                <ServicePrice
                  current={selectedTotals.current}
                  original={
                    selectedTotals.original &&
                    selectedTotals.original !== selectedTotals.current
                      ? selectedTotals.original
                      : null
                  }
                  className="font-medium text-accent-text"
                />
              </span>
            ) : null}
          </div>
        ) : null}
        <button
          type="button"
          disabled={activeSelectedIds.length === 0}
          onClick={onContinue}
          className="w-full rounded-full bg-accent px-6 py-4 font-display text-lg font-medium text-on-accent transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          Izaberi termin
        </button>
      </div>
    </>
  );
}
