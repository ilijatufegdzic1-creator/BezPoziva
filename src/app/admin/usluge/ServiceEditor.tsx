"use client";

import { useId, useState } from "react";
import { createService, updateService } from "@/app/admin/actions/services";
import {
  type Currency,
  type Service,
  type ServiceCategory,
  CURRENCIES,
  formatPrice,
} from "@/lib/booking";
import { NO_CATEGORY_LABEL } from "@/lib/service-list";
import { SaveButton } from "@/components/SaveButton";
import {
  draftFromService,
  emptyServiceDraft,
  type ServiceDraft,
} from "./service-draft";

/** The lengths most treatments have; anything else is typed in. */
const DURATION_PRESETS = [15, 30, 45, 60, 90, 120];

const chipClass = (selected: boolean) =>
  `rounded-full border px-3.5 py-1.5 text-sm transition ${
    selected
      ? "border-accent bg-accent font-medium text-on-accent"
      : "border-accent-muted/40 hover:border-accent"
  }`;

const fieldClass =
  "w-full min-w-0 rounded-xl border border-accent-muted/30 bg-surface p-3";

/**
 * One service: a new one (`service` is null) or an existing one. Beside the
 * list on a wide screen, in the list's place on a phone.
 */
export function ServiceEditor({
  service,
  initialCategory = "",
  categories,
  error = "",
  onSaved,
  onCreated,
  onClose,
  onRequestArchive,
}: {
  service: Service | null;
  /** The type a new service starts in. */
  initialCategory?: string;
  categories: ServiceCategory[];
  /** What went wrong outside the form (a refused delete). */
  error?: string;
  onSaved: (service: Service) => void;
  onCreated: (service: Service) => void;
  onClose: () => void;
  onRequestArchive?: () => void;
}) {
  const [draft, setDraft] = useState<ServiceDraft>(() =>
    service
      ? draftFromService(service)
      : { ...emptyServiceDraft(), category: initialCategory },
  );
  const [customDuration, setCustomDuration] = useState(
    () => service !== null && !DURATION_PRESETS.includes(service.duration),
  );
  const [formError, setFormError] = useState("");
  const titleId = useId();
  const nameId = useId();
  const priceId = useId();
  const detailsId = useId();

  const patch = (next: Partial<ServiceDraft>) =>
    setDraft((current) => ({ ...current, ...next }));

  // A type the service still carries although it is no longer in the list.
  const extraCategory =
    draft.category && !categories.some((item) => item.name === draft.category)
      ? draft.category
      : "";

  const save = async () => {
    const duration = Number.parseInt(draft.duration, 10);
    const price = formatPrice(draft.amount, draft.currency);
    const fields = {
      name: draft.name,
      duration,
      price,
      category: draft.category,
      details: draft.details,
    };
    const saved = {
      name: draft.name.trim(),
      duration,
      price,
      category: draft.category.trim(),
      details: draft.details.trim(),
    };
    if (service) {
      const result = await updateService({ id: service.id, ...fields });
      if (!result.ok) {
        setFormError(result.error);
        return false;
      }
      onSaved({ ...service, ...saved });
      return true;
    }
    const result = await createService(fields);
    if (!result.ok) {
      setFormError(result.error);
      return false;
    }
    onCreated({ id: result.id, sortOrder: result.sortOrder, ...saved });
    return true;
  };

  const shownError = formError || error;

  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-4 rounded-2xl border border-accent-muted/30 bg-background p-4 lg:shadow-lg"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="mb-1 block text-sm text-muted transition hover:text-accent-text lg:hidden"
          >
            ‹ Usluge
          </button>
          <h2 id={titleId} className="text-lg font-semibold">
            {service ? "Izmena usluge" : "Nova usluga"}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zatvori"
          className="hidden size-8 shrink-0 items-center justify-center rounded-full text-lg text-muted transition hover:bg-accent-muted/20 lg:flex"
        >
          ✕
        </button>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={nameId} className="text-sm font-medium">
          Naziv
        </label>
        <input
          id={nameId}
          type="text"
          value={draft.name}
          onChange={(event) => patch({ name: event.target.value })}
          placeholder="npr. Šišanje i feniranje"
          autoFocus={service === null}
          className={fieldClass}
        />
      </div>

      {categories.length > 0 || extraCategory ? (
        <div className="grid gap-1.5">
          <p className="text-sm font-medium">
            Tip <span className="font-normal text-muted">(grupa na sajtu)</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={draft.category === item.name}
                onClick={() => patch({ category: item.name })}
                className={chipClass(draft.category === item.name)}
              >
                {item.name}
              </button>
            ))}
            {extraCategory ? (
              <button type="button" aria-pressed className={chipClass(true)}>
                {extraCategory}
              </button>
            ) : null}
            <button
              type="button"
              aria-pressed={draft.category === ""}
              onClick={() => patch({ category: "" })}
              className={chipClass(draft.category === "")}
            >
              {NO_CATEGORY_LABEL}
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-1.5">
        <p className="text-sm font-medium">
          Trajanje <span className="font-normal text-muted">u minutima</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {DURATION_PRESETS.map((minutes) => {
            const selected =
              !customDuration && draft.duration === String(minutes);
            return (
              <button
                key={minutes}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setCustomDuration(false);
                  patch({ duration: String(minutes) });
                }}
                className={chipClass(selected)}
              >
                {minutes}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={customDuration}
            onClick={() => setCustomDuration(true)}
            className={chipClass(customDuration)}
          >
            Drugo
          </button>
        </div>
        {customDuration ? (
          <label className="flex max-w-40 items-center gap-2 rounded-xl border border-accent-muted/30 bg-surface pr-3">
            <input
              type="number"
              min={1}
              inputMode="numeric"
              value={draft.duration}
              onChange={(event) => patch({ duration: event.target.value })}
              aria-label="Trajanje u minutima"
              className="w-full min-w-0 rounded-xl bg-transparent p-3 outline-none"
            />
            <span className="text-sm text-muted">min</span>
          </label>
        ) : null}
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={priceId} className="text-sm font-medium">
          Cena
        </label>
        <div className="flex max-w-56 items-center rounded-xl border border-accent-muted/30 bg-surface">
          <input
            id={priceId}
            type="text"
            inputMode="decimal"
            value={draft.amount}
            onChange={(event) => patch({ amount: event.target.value })}
            placeholder="1.200"
            className="w-full min-w-0 rounded-xl bg-transparent p-3 outline-none"
          />
          <select
            value={draft.currency}
            onChange={(event) =>
              patch({ currency: event.target.value as Currency })
            }
            aria-label="Valuta"
            className="shrink-0 cursor-pointer rounded-xl bg-transparent py-3 pl-1 pr-2 text-sm text-muted outline-none"
          >
            {CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={detailsId} className="text-sm font-medium">
          Opis{" "}
          <span className="font-normal text-muted">
            (dugme „Detaljnije”, opciono)
          </span>
        </label>
        <textarea
          id={detailsId}
          value={draft.details}
          onChange={(event) => patch({ details: event.target.value })}
          rows={3}
          className={fieldClass}
        />
      </div>

      {shownError ? (
        <p role="alert" className="text-sm text-danger">
          {shownError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-t border-accent-muted/20 pt-4">
        {service && onRequestArchive ? (
          <button
            type="button"
            onClick={onRequestArchive}
            className="rounded-full px-2 py-2 text-sm text-danger transition hover:underline"
          >
            Arhiviraj
          </button>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-accent-muted/40 px-4 py-2 text-sm transition hover:bg-accent-muted/20"
          >
            Odustani
          </button>
          <SaveButton
            onClick={save}
            className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
          />
        </div>
      </div>
    </section>
  );
}
