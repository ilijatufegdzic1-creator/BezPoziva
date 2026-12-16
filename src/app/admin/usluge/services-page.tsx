"use client";

import { useCallback, useState } from "react";
import {
  deleteService,
  deleteServiceCategory,
  getServicesAdmin,
  updateService,
} from "@/app/admin/actions/services";
import {
  type Service,
  type ServiceCategory,
  formatPrice,
} from "@/lib/booking";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { PendingLink } from "@/components/PendingLink";
import { AllowMultiServiceCard } from "./AllowMultiServiceCard";
import { CategoryTypesSection } from "./CategoryTypesSection";
import { NewServiceForm } from "./NewServiceForm";
import { ServiceListItem } from "./ServiceListItem";
import {
  draftFromService,
  type ServiceDraft,
} from "./service-draft";

type PendingDelete =
  | { kind: "category"; id: string; label: string }
  | { kind: "service"; id: string; label: string };

const DELETE_MESSAGES: Record<PendingDelete["kind"], string> = {
  category: "Ovaj tip usluge će biti obrisan.",
  service: "Ova usluga će biti obrisana.",
};

export function ServicesPage({
  initialServices = [],
  initialCategories = [],
  initialAllowMultiService = true,
  loadError = "",
}: {
  initialServices?: Service[];
  initialCategories?: ServiceCategory[];
  initialAllowMultiService?: boolean;
  loadError?: string;
}) {
  const [message, setMessage] = useState(loadError);
  const [services, setServices] = useState(initialServices);
  const [categories, setCategories] = useState(initialCategories);
  const [drafts, setDrafts] = useState<Record<string, ServiceDraft>>(() =>
    Object.fromEntries(
      initialServices.map((item) => [item.id, draftFromService(item)]),
    ),
  );
  const [allowMultiService, setAllowMultiService] = useState(
    initialAllowMultiService,
  );
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null,
  );

  const reload = useCallback(async () => {
    const data = await getServicesAdmin();
    setServices(data.services);
    setCategories(data.categories);
    setDrafts(
      Object.fromEntries(
        data.services.map((item) => [item.id, draftFromService(item)]),
      ),
    );
    setAllowMultiService(data.allowMultiService);
  }, []);

  const handleDeleteCategory = async (id: string) => {
    const result = await deleteServiceCategory(id);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setPendingDelete(null);
    setMessage("");
    await reload();
  };

  const handleSaveService = async (id: string) => {
    const draft = drafts[id];
    if (!draft) return false;
    const duration = Number.parseInt(draft.duration, 10);
    const price = formatPrice(draft.amount, draft.currency);
    const result = await updateService({
      id,
      name: draft.name,
      duration,
      price,
      category: draft.category,
      details: draft.details,
    });
    if (!result.ok) {
      setMessage(result.error);
      return false;
    }
    setServices((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              name: draft.name.trim(),
              duration,
              price,
              category: draft.category.trim(),
              details: draft.details.trim(),
            }
          : item,
      ),
    );
    setMessage("");
    return true;
  };

  const handleDeleteService = async (id: string) => {
    const result = await deleteService(id);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setServices((current) => current.filter((item) => item.id !== id));
    setDrafts((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    setMessage("");
    setPendingDelete(null);
  };

  return (
    <AdminPageFrame>
      <PendingLink
        href="/admin/podesavanja"
        className="mb-4 inline-block rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-accent-text"
      >
        Nazad
      </PendingLink>
      <h1 className="mb-6 text-2xl font-semibold md:text-3xl">Usluge</h1>
      <div className="grid gap-10">
        <CategoryTypesSection
          categories={categories}
          onMessage={setMessage}
          onRequestDelete={({ id, label }) =>
            setPendingDelete({ kind: "category", id, label })
          }
          onReload={reload}
        />

        <div>
          <h2 className="mb-3 text-lg font-semibold">Usluge</h2>
          <AllowMultiServiceCard
            allowMultiService={allowMultiService}
            onAllowMultiServiceChange={setAllowMultiService}
            onMessage={setMessage}
          />
          <div className="grid gap-3">
            {services.map((item) => {
              const draft = drafts[item.id] ?? draftFromService(item);
              return (
                <ServiceListItem
                  key={item.id}
                  item={item}
                  draft={draft}
                  categories={categories}
                  onDraftChange={(next) =>
                    setDrafts((current) => ({
                      ...current,
                      [item.id]: next,
                    }))
                  }
                  onSave={() => handleSaveService(item.id)}
                  onRequestDelete={() =>
                    setPendingDelete({
                      kind: "service",
                      id: item.id,
                      label: item.name,
                    })
                  }
                />
              );
            })}
          </div>
          <div className="mt-4">
            <NewServiceForm
              categories={categories}
              onMessage={setMessage}
              onReload={reload}
              onCreated={(created) => {
                setServices((current) => [...current, created]);
                setDrafts((current) => ({
                  ...current,
                  [created.id]: draftFromService(created),
                }));
              }}
            />
          </div>
        </div>
      </div>

      {message ? (
        <p className="mt-4 rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm">
          {message}
        </p>
      ) : null}

      {pendingDelete ? (
        <ConfirmCancelModal
          message={DELETE_MESSAGES[pendingDelete.kind]}
          confirmLabel="Obriši"
          onConfirm={() => {
            if (pendingDelete.kind === "category") {
              return handleDeleteCategory(pendingDelete.id);
            }
            return handleDeleteService(pendingDelete.id);
          }}
          onClose={() => setPendingDelete(null)}
        />
      ) : null}
    </AdminPageFrame>
  );
}
