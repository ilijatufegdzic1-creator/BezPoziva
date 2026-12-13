"use client";

import { useState } from "react";
import { createService } from "@/app/admin/actions/services";
import {
  type Currency,
  type Service,
  type ServiceCategory,
  CURRENCIES,
  formatPrice,
} from "@/lib/booking";
import { SaveButton } from "@/components/SaveButton";
import { CategorySelect } from "./CategorySelect";
import { emptyServiceDraft, type ServiceDraft } from "./service-draft";

export function NewServiceForm({
  categories,
  onMessage,
  onCreated,
  onReload,
}: {
  categories: ServiceCategory[];
  onMessage: (message: string) => void;
  onCreated: (service: Service) => void;
  onReload: () => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<ServiceDraft>(emptyServiceDraft);

  const handleAdd = async () => {
    const duration = Number.parseInt(draft.duration, 10);
    const result = await createService({
      name: draft.name,
      duration,
      price: formatPrice(draft.amount, draft.currency),
      category: draft.category,
      details: draft.details,
    });
    if (!result.ok) {
      onMessage(result.error);
      return false;
    }
    if ("sortOrder" in result) {
      const created: Service = {
        id: result.id,
        name: draft.name.trim(),
        duration,
        price: formatPrice(draft.amount, draft.currency),
        sortOrder: result.sortOrder,
        category: draft.category.trim(),
        details: draft.details.trim(),
      };
      onCreated(created);
      setDraft(emptyServiceDraft());
      setAdding(false);
      onMessage("");
      return true;
    }
    setDraft(emptyServiceDraft());
    setAdding(false);
    onMessage("");
    await onReload();
    return true;
  };

  if (!adding) {
    return (
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
      >
        Dodaj
      </button>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <input
        type="text"
        value={draft.name}
        onChange={(event) =>
          setDraft((current) => ({ ...current, name: event.target.value }))
        }
        placeholder="Ime usluge"
        className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 sm:col-span-2"
      />
      <input
        type="number"
        min={1}
        value={draft.duration}
        onChange={(event) =>
          setDraft((current) => ({
            ...current,
            duration: event.target.value,
          }))
        }
        placeholder="Min"
        className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3"
      />
      <input
        type="text"
        value={draft.amount}
        onChange={(event) =>
          setDraft((current) => ({ ...current, amount: event.target.value }))
        }
        placeholder="1.200"
        className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3"
      />
      <select
        value={draft.currency}
        onChange={(event) =>
          setDraft((current) => ({
            ...current,
            currency: event.target.value as Currency,
          }))
        }
        className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3"
      >
        {CURRENCIES.map((itemCurrency) => (
          <option key={itemCurrency} value={itemCurrency}>
            {itemCurrency}
          </option>
        ))}
      </select>
      <CategorySelect
        value={draft.category}
        categories={categories}
        onChange={(value) =>
          setDraft((current) => ({ ...current, category: value }))
        }
      />
      <textarea
        value={draft.details}
        onChange={(event) =>
          setDraft((current) => ({
            ...current,
            details: event.target.value,
          }))
        }
        rows={3}
        placeholder="Detaljnije (opciono)"
        className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 sm:col-span-2"
      />
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <SaveButton
          onClick={() => handleAdd()}
          className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
        />
        <button
          type="button"
          onClick={() => {
            setAdding(false);
            setDraft(emptyServiceDraft());
          }}
          className="rounded-full border border-accent-muted/40 px-6 py-3 text-sm transition hover:border-accent"
        >
          Odustani
        </button>
      </div>
    </div>
  );
}
