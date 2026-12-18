"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { BusyButton } from "@/components/BusyButton";
import { PromoWeekdaysModal } from "@/components/PromoWeekdaysModal";
import type { Service } from "@/lib/booking";
import { PROMO_IMAGE_SIZE } from "@/lib/theme";
import { PromoCard } from "./PromoCard";
import { PromoDealCard, promoPriceInputId } from "./PromoDealCard";
import { PromoServicePicker } from "./PromoServicePicker";
import {
  type PromoDraft,
  type PromoStatus,
  type PromoStep,
  MISSING_PRICE_MESSAGE,
  OPEN_ENDED_TEXT,
  PROMO_STEPS,
  dealsMissingPrice,
  expiryChoices,
  isDraftEmpty,
  largestSaving,
  promoStatus,
  remainingText,
  rowsFromDraft,
} from "./promo-model";

const PRIMARY =
  "w-full rounded-full bg-accent px-6 py-3.5 font-semibold text-on-accent transition hover:bg-accent-hover";
const SECONDARY =
  "w-full rounded-full border border-accent-muted/40 px-4 py-3.5 font-medium transition hover:border-accent";
const CHOICE = "rounded-full px-3.5 py-2 text-[13px] transition";
const CHOICE_ON = "bg-accent font-semibold text-on-accent";
const CHOICE_OFF =
  "border border-accent-muted/40 text-foreground hover:border-accent";

function StepIntro({
  headingRef,
  title,
  children,
}: {
  headingRef: Ref<HTMLHeadingElement>;
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-xl font-semibold outline-none"
      >
        {title}
      </h2>
      <p className="mt-1 text-sm text-muted">{children}</p>
    </div>
  );
}

function StepFooter({
  onBack,
  children,
}: {
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-2">
      {onBack ? (
        <div className="flex-1">
          <button type="button" onClick={onBack} className={SECONDARY}>
            Nazad
          </button>
        </div>
      ) : null}
      <div className="flex-[2]">{children}</div>
    </div>
  );
}

/** Until when the promotion runs, said the same way on every step. */
function ExpiryNote({ id, status }: { id?: string; status: PromoStatus }) {
  const expired = status.kind === "expired";
  return (
    <p
      id={id}
      className={`rounded-xl border px-3 py-3 text-sm ${
        expired
          ? "border-danger/30 bg-danger-tint text-foreground"
          : "border-accent-muted/20 text-muted"
      }`}
    >
      {expired
        ? `Ovaj datum je prošao (${status.until}): klijenti neće videti promociju.`
        : status.kind === "open"
          ? OPEN_ENDED_TEXT
          : `${remainingText(status)}.`}
    </p>
  );
}

export function PromoEditor({
  isNew,
  step,
  draft,
  services,
  imageUrl,
  today,
  onChange,
  onStep,
  onClose,
  onSave,
  onUpload,
}: {
  /** No promotion is stored yet. */
  isNew: boolean;
  step: PromoStep;
  draft: PromoDraft;
  services: Service[];
  /** The stored image: an upload replaces it at once. */
  imageUrl: string | null;
  today: string;
  onChange: (recipe: (draft: PromoDraft) => PromoDraft) => void;
  onStep: (step: PromoStep) => void;
  /** Back to the overview; the page asks first when there are changes. */
  onClose: () => void;
  /** Resolves to an error message, or null once saved. */
  onSave: () => Promise<string | null>;
  onUpload: (file: File) => Promise<string | null>;
}) {
  const [showMissingPrice, setShowMissingPrice] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [weekdaysFor, setWeekdaysFor] = useState<string | null>(null);
  const [focusPrice, setFocusPrice] = useState<{ serviceId: string } | null>(
    null,
  );
  const [saveError, setSaveError] = useState("");
  const [upload, setUpload] = useState<{
    busy: boolean;
    note: string;
    failed: boolean;
  }>({ busy: false, note: "", failed: false });
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Each step starts at its heading, for the keyboard and for screen readers.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (!focusPrice) return;
    document.getElementById(promoPriceInputId(focusPrice.serviceId))?.focus();
  }, [focusPrice]);

  const chosen = draft.deals.flatMap((deal) => {
    const service = services.find((item) => item.id === deal.serviceId);
    return service ? [{ deal, service }] : [];
  });
  const usedIds = new Set(draft.deals.map((deal) => deal.serviceId));
  const freeServices = services.filter((item) => !usedIds.has(item.id));
  const missingPrice = dealsMissingPrice(draft.deals);
  const saving = largestSaving(draft.deals, services);
  const status = promoStatus(draft.expiresOn, today);
  const weekdaysDeal = draft.deals.find(
    (deal) => deal.serviceId === weekdaysFor,
  );

  const changeDeal = (
    serviceId: string,
    patch: { amount?: string; weekdays?: number[] },
  ) => {
    onChange((current) => ({
      ...current,
      deals: current.deals.map((deal) =>
        deal.serviceId === serviceId ? { ...deal, ...patch } : deal,
      ),
    }));
  };

  const pointAtMissingPrice = () => {
    setShowMissingPrice(true);
    const first = draft.deals.find((deal) => !deal.amount.trim());
    if (first) setFocusPrice({ serviceId: first.serviceId });
  };

  const goTo = (next: PromoStep) => {
    // Nothing past the prices makes sense while one of them is missing.
    if (next > 1 && missingPrice) {
      pointAtMissingPrice();
      if (step !== 1) onStep(1);
      return;
    }
    onStep(next);
  };

  const handleSave = async () => {
    if (missingPrice) {
      pointAtMissingPrice();
      onStep(1);
      return false;
    }
    if (isDraftEmpty(draft, imageUrl)) {
      setSaveError(
        "Promocija je prazna: dodajte bar jednu uslugu, sliku ili opis.",
      );
      return false;
    }
    setSaveError("");
    const error = await onSave();
    if (error) {
      setSaveError(error);
      return false;
    }
    return true;
  };

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUpload({ busy: true, note: "", failed: false });
    const error = await onUpload(file);
    setUpload(
      error
        ? { busy: false, note: error, failed: true }
        : { busy: false, note: "Slika je sačuvana.", failed: false },
    );
  };

  return (
    <div className="grid max-w-2xl gap-5">
      <div>
        <button
          type="button"
          onClick={onClose}
          className="-ml-1 rounded-lg px-1 py-1 text-sm text-accent-text transition hover:underline"
        >
          <span aria-hidden>‹ </span>Promocije
        </button>
        <h1 className="mt-1 text-2xl font-semibold md:text-3xl">
          {isNew ? "Nova promocija" : "Izmena promocije"}
        </h1>
      </div>

      <nav aria-label="Koraci">
        <ol className="grid grid-cols-4 gap-1.5">
          {PROMO_STEPS.map((item) => {
            const current = item.step === step;
            return (
              <li key={item.step}>
                <button
                  type="button"
                  onClick={() => goTo(item.step)}
                  aria-current={current ? "step" : undefined}
                  className="group block w-full text-center"
                >
                  <span
                    className={`block h-1 rounded-full transition-colors ${
                      item.step <= step ? "bg-accent" : "bg-accent-muted/25"
                    }`}
                  />
                  <span
                    className={`mt-1.5 block text-xs leading-tight ${
                      current
                        ? "font-semibold text-foreground"
                        : "text-muted group-hover:text-foreground"
                    }`}
                  >
                    {item.step}. {item.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 1 ? (
        <section className="grid gap-4">
          <StepIntro
            headingRef={headingRef}
            title="Koje usluge su na popustu?"
          >
            Upišite novu cenu i izaberite kojim danima važi.
          </StepIntro>

          {chosen.length > 0 ? (
            <ul className="grid gap-3">
              {chosen.map(({ deal, service }) => (
                <PromoDealCard
                  key={service.id}
                  service={service}
                  deal={deal}
                  showMissingPrice={showMissingPrice}
                  onAmountChange={(amount) => changeDeal(service.id, { amount })}
                  onAllDays={() => changeDeal(service.id, { weekdays: [] })}
                  onChooseDays={() => setWeekdaysFor(service.id)}
                  onRemove={() =>
                    onChange((current) => ({
                      ...current,
                      deals: current.deals.filter(
                        (item) => item.serviceId !== service.id,
                      ),
                    }))
                  }
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              Još nijedna usluga nije na popustu.
            </p>
          )}

          {freeServices.length > 0 || services.length === 0 ? (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="rounded-2xl border border-dashed border-accent-muted/60 px-4 py-3.5 font-medium text-accent-text transition hover:border-accent hover:bg-accent-muted/10"
            >
              + Dodaj uslugu
            </button>
          ) : (
            <p className="text-center text-sm text-muted">
              Sve usluge su već na ovoj promociji.
            </p>
          )}

          <div className="mt-2 grid gap-2">
            {showMissingPrice && missingPrice ? (
              <p role="alert" className="text-center text-sm text-danger">
                {MISSING_PRICE_MESSAGE}
              </p>
            ) : saving ? (
              <p className="text-center text-[13px] text-muted">
                Klijent štedi do {saving} po terminu
              </p>
            ) : null}
            <StepFooter>
              <button
                type="button"
                onClick={() => goTo(2)}
                className={PRIMARY}
              >
                Dalje: rok trajanja
              </button>
            </StepFooter>
          </div>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="settle-in grid gap-4">
          <StepIntro headingRef={headingRef} title="Do kada traje promocija?">
            Poslednji dan se računa. Posle njega klijenti više ne vide
            promociju.
          </StepIntro>

          <div
            role="group"
            aria-label="Brzi izbor roka"
            className="flex flex-wrap gap-1.5"
          >
            {expiryChoices(today).map((choice) => {
              const on = draft.expiresOn === choice.value;
              return (
                <button
                  key={choice.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    onChange((current) => ({
                      ...current,
                      expiresOn: choice.value,
                    }))
                  }
                  className={`${CHOICE} ${on ? CHOICE_ON : CHOICE_OFF}`}
                >
                  {choice.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={!draft.expiresOn}
              onClick={() =>
                onChange((current) => ({ ...current, expiresOn: "" }))
              }
              className={`${CHOICE} ${draft.expiresOn ? CHOICE_OFF : CHOICE_ON}`}
            >
              Bez roka
            </button>
          </div>

          <div className="grid gap-1 text-sm">
            <label htmlFor="promo-expires-on" className="text-muted">
              Rok trajanja
            </label>
            <input
              id="promo-expires-on"
              type="date"
              value={draft.expiresOn}
              onChange={(event) => {
                const { value } = event.target;
                onChange((current) => ({ ...current, expiresOn: value }));
              }}
              aria-describedby="promo-expires-note"
              className="w-full rounded-xl border border-accent-muted/30 bg-background p-3"
            />
          </div>

          <ExpiryNote id="promo-expires-note" status={status} />

          <StepFooter onBack={() => onStep(1)}>
            <button type="button" onClick={() => goTo(3)} className={PRIMARY}>
              Dalje: slika i opis
            </button>
          </StepFooter>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="settle-in grid gap-4">
          <StepIntro headingRef={headingRef} title="Slika i opis">
            Oboje je po želji: promocija radi i samo sa cenama.
          </StepIntro>

          <div className="grid gap-3 rounded-2xl border border-accent-muted/25 bg-surface p-4">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt="Slika promocije"
                className="mx-auto block h-auto max-h-72 w-auto max-w-full rounded-xl border border-accent-muted/20 object-contain"
              />
            ) : (
              <p className="rounded-xl border border-dashed border-accent-muted/40 px-3 py-8 text-center text-sm text-muted">
                Još nema slike.
              </p>
            )}
            <div>
              <label
                className={`inline-flex w-fit items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 focus-within:ring-offset-surface ${
                  upload.busy
                    ? "cursor-wait opacity-60"
                    : "cursor-pointer hover:bg-accent-hover"
                }`}
              >
                {upload.busy
                  ? "Slika se čuva…"
                  : imageUrl
                    ? "Zamenite sliku"
                    : "Izaberite sliku"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/svg+xml"
                  disabled={upload.busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    void handleUpload(file);
                  }}
                  className="sr-only"
                />
              </label>
              <p className="mt-2 text-xs leading-snug text-muted">
                Slika se čuva odmah, čim je izaberete: ne čeka dugme „Sačuvaj
                promociju“. Preporuka za telefon: {PROMO_IMAGE_SIZE}.
              </p>
            </div>
            <p
              role="status"
              className={`text-sm ${upload.failed ? "text-danger" : "text-muted"} ${
                upload.note ? "" : "sr-only"
              }`}
            >
              {upload.note}
            </p>
          </div>

          <div className="grid gap-1 text-sm">
            <label htmlFor="promo-text" className="text-muted">
              Opis
            </label>
            <textarea
              id="promo-text"
              value={draft.text}
              onChange={(event) => {
                const { value } = event.target;
                onChange((current) => ({ ...current, text: value }));
              }}
              placeholder="Npr. Praznična ponuda: sredite se pre Nove godine po nižoj ceni."
              rows={4}
              className="w-full rounded-xl border border-accent-muted/30 bg-background p-3 text-sm"
            />
          </div>

          <StepFooter onBack={() => onStep(2)}>
            <button type="button" onClick={() => goTo(4)} className={PRIMARY}>
              Dalje: pregled
            </button>
          </StepFooter>
        </section>
      ) : null}

      {step === 4 ? (
        <section className="settle-in grid gap-4">
          <StepIntro headingRef={headingRef} title="Proverite pre čuvanja">
            Ovako će promocija izgledati kada je sačuvate.
          </StepIntro>

          <ExpiryNote status={status} />

          <PromoCard
            imageUrl={imageUrl}
            text={draft.text}
            rows={rowsFromDraft(draft.deals, services)}
          />

          {saveError ? (
            <p
              role="alert"
              className="settle-in rounded-xl border border-danger/30 bg-danger-tint px-3 py-3 text-sm"
            >
              {saveError}
            </p>
          ) : null}

          <StepFooter onBack={() => onStep(3)}>
            <BusyButton onClick={handleSave} className={PRIMARY}>
              Sačuvaj promociju
            </BusyButton>
          </StepFooter>
        </section>
      ) : null}

      {pickerOpen ? (
        <PromoServicePicker
          services={freeServices}
          hasAnyService={services.length > 0}
          onClose={() => setPickerOpen(false)}
          onPick={(serviceId) => {
            onChange((current) =>
              current.deals.some((deal) => deal.serviceId === serviceId)
                ? current
                : {
                    ...current,
                    deals: [
                      ...current.deals,
                      { serviceId, amount: "", weekdays: [] },
                    ],
                  },
            );
            setPickerOpen(false);
            setShowMissingPrice(false);
            setFocusPrice({ serviceId });
          }}
        />
      ) : null}

      {weekdaysDeal ? (
        <PromoWeekdaysModal
          initialDays={weekdaysDeal.weekdays}
          onConfirm={(days) => {
            changeDeal(weekdaysDeal.serviceId, { weekdays: days });
            setWeekdaysFor(null);
          }}
          onClose={() => setWeekdaysFor(null)}
        />
      ) : null}
    </div>
  );
}
