"use client";

import { useState } from "react";
import {
  createServiceCategory,
  updateServiceCategory,
} from "@/app/admin/actions/services";
import type { ServiceCategory } from "@/lib/booking";
import { SaveButton } from "@/components/SaveButton";

const draftsFromCategories = (categories: ServiceCategory[]) =>
  Object.fromEntries(categories.map((item) => [item.id, item.name]));

const categoriesKey = (categories: ServiceCategory[]) =>
  categories.map((item) => `${item.id}:${item.name}`).join("|");

export function CategoryTypesSection({
  categories,
  onMessage,
  onRequestDelete,
  onReload,
}: {
  categories: ServiceCategory[];
  onMessage: (message: string) => void;
  onRequestDelete: (payload: { id: string; label: string }) => void;
  onReload: () => Promise<void>;
}) {
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [categoryDrafts, setCategoryDrafts] = useState<Record<string, string>>(
    () => draftsFromCategories(categories),
  );
  const [syncedKey, setSyncedKey] = useState(() => categoriesKey(categories));
  const nextKey = categoriesKey(categories);
  if (nextKey !== syncedKey) {
    setSyncedKey(nextKey);
    setCategoryDrafts(draftsFromCategories(categories));
  }

  const handleSaveCategory = async (id: string) => {
    const result = await updateServiceCategory(id, categoryDrafts[id] ?? "");
    if (!result.ok) {
      onMessage(result.error);
      return false;
    }
    onMessage("");
    setEditingCategoryId(null);
    await onReload();
    return true;
  };

  const handleAddCategory = async () => {
    const result = await createServiceCategory(newCategory);
    if (!result.ok) {
      onMessage(result.error);
      return false;
    }
    setNewCategory("");
    setAddingCategory(false);
    onMessage("");
    await onReload();
    return true;
  };

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Tipovi</h2>
      <p className="mb-3 text-sm text-muted">
        Tipovi dele usluge na grupe (npr. Muško i Žensko, Nokti i Tretmani). Ako
        radite samo jednu vrstu usluga, ostavite ovo prazno.
      </p>
      <div className="grid gap-3">
        {categories.map((item) => {
          const editing = editingCategoryId === item.id;
          const draft = categoryDrafts[item.id] ?? item.name;
          return (
            <article
              key={item.id}
              className="grid gap-3 rounded-xl border bg-surface border-accent-muted/20 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-medium">{item.name}</p>
                <button
                  type="button"
                  onClick={() =>
                    setEditingCategoryId(editing ? null : item.id)
                  }
                  className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
                >
                  {editing ? "Zatvori" : "Izmeni"}
                </button>
              </div>
              {editing ? (
                <div className="flex flex-col gap-3 md:flex-row">
                  <input
                    type="text"
                    value={draft}
                    onChange={(event) =>
                      setCategoryDrafts((current) => ({
                        ...current,
                        [item.id]: event.target.value,
                      }))
                    }
                    className="flex-1 rounded-xl border border-accent-muted/30 bg-background p-3"
                  />
                  <SaveButton
                    onClick={() => handleSaveCategory(item.id)}
                    className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onRequestDelete({ id: item.id, label: item.name })
                    }
                    className="rounded-lg border border-danger/40 px-3 py-1 text-sm hover:bg-danger/20"
                  >
                    Obriši
                  </button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
      <div className="mt-4">
        {addingCategory ? (
          <div className="flex flex-col gap-3 md:flex-row">
            <input
              type="text"
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void handleAddCategory();
              }}
              placeholder="Ime tipa"
              className="flex-1 rounded-xl border border-accent-muted/30 bg-background p-3"
            />
            <SaveButton
              onClick={() => handleAddCategory()}
              className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
            />
            <button
              type="button"
              onClick={() => {
                setAddingCategory(false);
                setNewCategory("");
              }}
              className="rounded-full border border-accent-muted/40 px-6 py-3 text-sm transition hover:border-accent"
            >
              Odustani
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAddingCategory(true)}
            className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
          >
            Dodaj
          </button>
        )}
      </div>
    </div>
  );
}
