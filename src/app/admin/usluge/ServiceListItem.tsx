"use client";

import { useState } from "react";
import {
  type Currency,
  type Service,
  type ServiceCategory,
  CURRENCIES,
} from "@/lib/booking";
import { SaveButton } from "@/components/SaveButton";
import { CategorySelect } from "./CategorySelect";
import type { ServiceDraft } from "./service-draft";

export function ServiceListItem({
  item,
  draft,
  categories,
  onDraftChange,
  onSave,
  onRequestDelete,
}: {
  item: Service;
  draft: ServiceDraft;
  categories: ServiceCategory[];
  onDraftChange: (draft: ServiceDraft) => void;
  onSave: () => Promise<boolean>;
  onRequestDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <article className="grid gap-3 rounded-xl border bg-surface border-accent-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{item.name}</p>
          <p className="mt-1 text-sm text-muted">
            {item.category ? `${item.category} · ` : ""}
            {item.duration} min · {item.price}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing((current) => !current)}
          className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
        >
          {editing ? "Zatvori" : "Izmeni"}
        </button>
      </div>
      {editing ? (
        <>
          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1 sm:col-span-2">
              <input
                type="text"
                value={draft.name}
                onChange={(event) =>
                  onDraftChange({ ...draft, name: event.target.value })
                }
                className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3"
              />
              <span className="text-xs text-muted">naziv</span>
            </label>
            <label className="grid min-w-0 gap-1">
              <input
                type="number"
                min={1}
                value={draft.duration}
                onChange={(event) =>
                  onDraftChange({ ...draft, duration: event.target.value })
                }
                className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3"
              />
              <span className="text-xs text-muted">trajanje</span>
            </label>
            <label className="grid min-w-0 gap-1">
              <input
                type="text"
                value={draft.amount}
                onChange={(event) =>
                  onDraftChange({ ...draft, amount: event.target.value })
                }
                className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3"
              />
              <span className="text-xs text-muted">cena</span>
            </label>
            <label className="grid min-w-0 gap-1">
              <select
                value={draft.currency}
                onChange={(event) =>
                  onDraftChange({
                    ...draft,
                    currency: event.target.value as Currency,
                  })
                }
                className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3"
              >
                {CURRENCIES.map((itemCurrency) => (
                  <option key={itemCurrency} value={itemCurrency}>
                    {itemCurrency}
                  </option>
                ))}
              </select>
              <span className="text-xs text-muted">valuta</span>
            </label>
            <CategorySelect
              value={draft.category}
              categories={categories}
              onChange={(value) =>
                onDraftChange({ ...draft, category: value })
              }
            />
            <label className="grid min-w-0 gap-1 sm:col-span-2">
              <textarea
                value={draft.details}
                onChange={(event) =>
                  onDraftChange({ ...draft, details: event.target.value })
                }
                rows={3}
                placeholder="Tekst za dugme Detaljnije"
                className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3"
              />
              <span className="text-xs text-muted">detaljnije (opciono)</span>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <SaveButton
              onClick={async () => {
                const ok = await onSave();
                if (ok) setEditing(false);
                return ok;
              }}
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
            />
            <button
              type="button"
              onClick={onRequestDelete}
              className="rounded-lg border border-danger/40 px-3 py-1 text-sm hover:bg-danger/20"
            >
              Obriši
            </button>
          </div>
        </>
      ) : null}
    </article>
  );
}
