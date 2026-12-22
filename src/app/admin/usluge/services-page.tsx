"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  archiveService,
  createServiceCategory,
  deleteServiceCategory,
  reorderServiceList,
  restoreService,
  type ServicesAdminData,
  updateServiceCategory,
  updateServicePrices,
} from "@/app/admin/actions/services";
import { updateAllowMultiService } from "@/app/admin/actions/settings";
import {
  type Currency,
  type Service,
  type ServiceCategory,
  displayPrice,
  formatPrice,
  parsePrice,
} from "@/lib/booking";
import {
  type ServiceGroup,
  countWord,
  groupServices,
  matchesSearch,
  moveItem,
  raiseAmount,
  roundAmount,
} from "@/lib/service-list";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { ArchivedList } from "@/components/ArchivedList";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { SaveButton } from "@/components/SaveButton";
import { SegmentedControl } from "@/components/SegmentedControl";
import {
  UnsavedBar,
  unsavedBarGhostButton,
  unsavedBarPrimaryButton,
} from "@/components/UnsavedBar";
import { onIdle } from "@/lib/idle";

// The side editor opens on a tap: loaded on its own, once the page is idle.
const loadServiceEditor = () =>
  import("./ServiceEditor").then((mod) => mod.ServiceEditor);
const ServiceEditor = dynamic(loadServiceEditor);

/** What the list is being used for; prices and order are changed in bulk. */
type Mode = "view" | "prices" | "order";

type Editing =
  | { kind: "edit"; id: string }
  | { kind: "new"; category: string }
  | null;

/** What waits for a yes: deleting a type, or archiving a service. */
type PendingRemoval =
  | { kind: "category"; id: string }
  | { kind: "service"; id: string };

const REMOVAL_TEXT: Record<
  PendingRemoval["kind"],
  { message: string; confirmLabel: string }
> = {
  category: {
    message: "Tip će biti obrisan. Njegove usluge ostaju, bez tipa.",
    confirmLabel: "Obriši",
  },
  service: {
    message:
      "Klijenti više neće moći da zakažu ovu uslugu. Već zakazani termini, zarada i poeni ostaju isti, a uslugu možete da vratite.",
    confirmLabel: "Arhiviraj",
  },
};

const ghostButton =
  "rounded-full border border-accent-muted/40 px-4 py-2 text-sm transition hover:bg-accent-muted/20 disabled:opacity-40 disabled:hover:bg-transparent";

const smallButton =
  "rounded-full border border-accent-muted/40 px-3 py-1.5 text-sm transition hover:bg-accent-muted/20";

const listClass =
  "divide-y divide-accent-muted/15 overflow-hidden rounded-xl border border-accent-muted/25 bg-surface";

const amountOf = (service: Service) => parsePrice(service.price).amount.trim();

const serviceOrder = (groups: ServiceGroup[]) =>
  groups.flatMap((group) => group.services.map((item) => item.id)).join("|");

const categoryOrder = (groups: ServiceGroup[]) =>
  groups.map((group) => group.key).join("|");

/** Up and down, for the order of a service or of a type. */
function MoveButtons({
  label,
  canUp,
  canDown,
  onMove,
}: {
  label: string;
  canUp: boolean;
  canDown: boolean;
  onMove: (delta: -1 | 1) => void;
}) {
  const buttonClass =
    "flex size-9 items-center justify-center rounded-full border border-accent-muted/40 transition hover:bg-accent-muted/20 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <span className="flex shrink-0 gap-1.5">
      <button
        type="button"
        aria-label={`${label}: gore`}
        disabled={!canUp}
        onClick={() => onMove(-1)}
        className={buttonClass}
      >
        ↑
      </button>
      <button
        type="button"
        aria-label={`${label}: dole`}
        disabled={!canDown}
        onClick={() => onMove(1)}
        className={buttonClass}
      >
        ↓
      </button>
    </span>
  );
}

export function ServicesPage({
  initialServices = [],
  initialArchived = [],
  initialCategories = [],
  initialAllowMultiService = true,
  initialPromoServiceIds = [],
  loadError = "",
}: {
  initialServices?: Service[];
  initialArchived?: Service[];
  initialCategories?: ServiceCategory[];
  initialAllowMultiService?: boolean;
  initialPromoServiceIds?: string[];
  loadError?: string;
}) {
  const [services, setServices] = useState(initialServices);
  const [archived, setArchived] = useState(initialArchived);
  useEffect(() => onIdle(() => void loadServiceEditor().catch(() => {})), []);
  const [categories, setCategories] = useState(initialCategories);
  const [promoIds, setPromoIds] = useState(initialPromoServiceIds);
  const [allowMultiService, setAllowMultiService] = useState(
    initialAllowMultiService,
  );
  const [mode, setMode] = useState<Mode>("view");
  const [editing, setEditing] = useState<Editing>(null);
  const [editorError, setEditorError] = useState("");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState(loadError);
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(
    null,
  );
  // Prices mode: the amount typed for each service, and how many the last
  // "all at once" step had to skip because they are not plain numbers.
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [skipped, setSkipped] = useState(0);
  // Order mode: the groups as rearranged, not saved yet.
  const [orderDraft, setOrderDraft] = useState<ServiceGroup[] | null>(null);
  // Types are renamed and added on the list itself.
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [newType, setNewType] = useState<string | null>(null);
  const [typeError, setTypeError] = useState("");

  const savedGroups = useMemo(
    () => groupServices(services, categories),
    [services, categories],
  );
  const groups = mode === "order" && orderDraft ? orderDraft : savedGroups;
  const hasTypes = categories.length > 0;
  const searching = mode !== "order" && query.trim() !== "";
  const shownGroups = searching
    ? groups
        .map((group) => ({
          ...group,
          services: group.services.filter((item) =>
            matchesSearch(item.name, query),
          ),
        }))
        .filter((group) => group.services.length > 0)
    : groups;

  // The actions on service types answer with the fresh lists, so the page
  // takes them from the result instead of asking the server a second time.
  const adopt = useCallback((data: ServicesAdminData) => {
    setServices(data.services);
    setArchived(data.archivedServices);
    setCategories(data.categories);
    setAllowMultiService(data.allowMultiService);
    setPromoIds(data.promoServiceIds);
  }, []);

  const leaveMode = () => {
    setMode("view");
    setPriceDrafts({});
    setSkipped(0);
    setOrderDraft(null);
    setNotice("");
  };

  const closeTypeForms = () => {
    setRenaming(null);
    setNewType(null);
    setTypeError("");
  };

  /* ---- one service ---- */

  const openEditor = (next: Exclude<Editing, null>) => {
    if (mode !== "view") return;
    closeTypeForms();
    setEditorError("");
    setEditing(next);
    // On a phone the form takes the list's place, so it starts at the top.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      window.scrollTo({ top: 0 });
    }
  };

  const closeEditor = () => {
    setEditing(null);
    setEditorError("");
  };

  const editedService =
    editing?.kind === "edit"
      ? (services.find((item) => item.id === editing.id) ?? null)
      : null;

  const handleArchiveService = async (id: string) => {
    const result = await archiveService(id);
    setPendingRemoval(null);
    if (!result.ok) {
      setEditorError(result.error);
      return;
    }
    adopt(result.data);
    closeEditor();
  };

  const handleRestoreService = async (id: string) => {
    const result = await restoreService(id);
    if (!result.ok) {
      setNotice(result.error);
      return;
    }
    setNotice("");
    adopt(result.data);
  };

  /* ---- types ---- */

  const handleRename = async () => {
    if (!renaming) return false;
    const result = await updateServiceCategory(renaming.id, renaming.name);
    if (!result.ok) {
      setTypeError(result.error);
      return false;
    }
    closeTypeForms();
    adopt(result.data);
    return true;
  };

  const handleAddType = async () => {
    const result = await createServiceCategory(newType ?? "");
    if (!result.ok) {
      setTypeError(result.error);
      return false;
    }
    closeTypeForms();
    adopt(result.data);
    return true;
  };

  const handleDeleteCategory = async (id: string) => {
    const result = await deleteServiceCategory(id);
    setPendingRemoval(null);
    if (!result.ok) {
      setTypeError(result.error);
      return;
    }
    closeTypeForms();
    adopt(result.data);
  };

  /* ---- how many services a client picks ---- */

  const handleAllowMultiService = async (next: boolean) => {
    const previous = allowMultiService;
    if (next === previous) return;
    setAllowMultiService(next);
    const result = await updateAllowMultiService(next);
    if (!result.ok) {
      setAllowMultiService(previous);
      setNotice(result.error);
      return;
    }
    setNotice("");
  };

  /* ---- prices, all at once ---- */

  const startPrices = () => {
    closeEditor();
    closeTypeForms();
    setPriceDrafts(
      Object.fromEntries(services.map((item) => [item.id, amountOf(item)])),
    );
    setSkipped(0);
    setNotice("");
    setMode("prices");
  };

  const changedPrices = services.filter(
    (item) => (priceDrafts[item.id] ?? "").trim() !== amountOf(item),
  );

  const changeAllPrices = (
    change: (amount: string, currency: Currency) => string | null,
  ) => {
    let missed = 0;
    const next = { ...priceDrafts };
    for (const item of services) {
      const changed = change(
        next[item.id] ?? "",
        parsePrice(item.price).currency,
      );
      if (changed === null) missed += 1;
      else next[item.id] = changed;
    }
    setPriceDrafts(next);
    setSkipped(missed);
  };

  const savePrices = async () => {
    const items = changedPrices.map((item) => ({
      id: item.id,
      price: formatPrice(
        priceDrafts[item.id] ?? "",
        parsePrice(item.price).currency,
      ),
    }));
    if (items.some((item) => !item.price)) {
      setNotice("Unesite cenu za svaku uslugu.");
      return false;
    }
    const result = await updateServicePrices(items);
    if (!result.ok) {
      setNotice(result.error);
      return false;
    }
    const prices = new Map(items.map((item) => [item.id, item.price]));
    setServices((current) =>
      current.map((item) =>
        prices.has(item.id) ? { ...item, price: prices.get(item.id)! } : item,
      ),
    );
    leaveMode();
    return true;
  };

  const onlyDinars = services.every(
    (item) => parsePrice(item.price).currency === "RSD",
  );

  /* ---- order ---- */

  const startOrder = () => {
    closeEditor();
    closeTypeForms();
    setQuery("");
    setOrderDraft(savedGroups);
    setNotice("");
    setMode("order");
  };

  const moveService = (groupKey: string, index: number, delta: -1 | 1) =>
    setOrderDraft((current) =>
      (current ?? savedGroups).map((group) =>
        group.key === groupKey
          ? { ...group, services: moveItem(group.services, index, delta) }
          : group,
      ),
    );

  // Only real types move; the services without one stay at the end.
  const moveGroup = (index: number, delta: -1 | 1) =>
    setOrderDraft((current) => {
      const all = current ?? savedGroups;
      return [
        ...moveItem(
          all.filter((group) => group.category),
          index,
          delta,
        ),
        ...all.filter((group) => !group.category),
      ];
    });

  const orderChanged =
    orderDraft !== null &&
    (serviceOrder(orderDraft) !== serviceOrder(savedGroups) ||
      categoryOrder(orderDraft) !== categoryOrder(savedGroups));

  const saveOrder = async () => {
    if (!orderDraft) return false;
    const orderedServices = orderDraft.flatMap((group) => group.services);
    const orderedCategories = orderDraft.flatMap((group) =>
      group.category ? [group.category] : [],
    );
    const result = await reorderServiceList({
      serviceIds: orderedServices.map((item) => item.id),
      categoryIds: orderedCategories.map((item) => item.id),
    });
    if (!result.ok) {
      setNotice(result.error);
      return false;
    }
    setServices(
      orderedServices.map((item, index) => ({ ...item, sortOrder: index + 1 })),
    );
    setCategories(
      orderedCategories.map((item, index) => ({
        ...item,
        sortOrder: index + 1,
      })),
    );
    leaveMode();
    return true;
  };

  /* ---- rows ---- */

  const serviceRow = (
    group: ServiceGroup,
    item: Service,
    index: number,
  ) => {
    const promo = promoIds.includes(item.id);
    // While prices are changed the old one stands under the name, not beside
    // the field: on a phone there is no room for both, and the name would be
    // cut the moment a price changes. The name may take a second line there.
    const oldAmount =
      mode === "prices" &&
      (priceDrafts[item.id] ?? "").trim() !== amountOf(item)
        ? amountOf(item)
        : "";
    const name = (
      <span className="min-w-0 flex-1">
        <span
          className={`block font-medium ${
            mode === "prices"
              ? "line-clamp-2 [overflow-wrap:anywhere]"
              : "truncate"
          }`}
        >
          {item.name}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          {item.duration} min
          {oldAmount ? (
            <span className="tabular-nums">
              <span className="sr-only">stara cena </span>
              <s>{oldAmount}</s>
            </span>
          ) : null}
          {promo ? (
            <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-on-accent">
              Promocija
            </span>
          ) : null}
        </span>
      </span>
    );

    if (mode === "prices") {
      const { currency } = parsePrice(item.price);
      const draft = priceDrafts[item.id] ?? "";
      const changed = draft.trim() !== amountOf(item);
      return (
        <li key={item.id} className="flex items-center gap-3 px-4 py-2.5">
          {name}
          <label
            className={`flex w-28 shrink-0 sm:w-32 items-center rounded-lg border bg-background pr-2 ${
              changed
                ? "border-accent ring-1 ring-accent"
                : "border-accent-muted/30"
            }`}
          >
            <input
              type="text"
              inputMode="decimal"
              value={draft}
              onChange={(event) => {
                setSkipped(0);
                setPriceDrafts((current) => ({
                  ...current,
                  [item.id]: event.target.value,
                }));
              }}
              aria-label={`Cena: ${item.name}`}
              className={`w-full min-w-0 rounded-lg bg-transparent px-2.5 py-2 text-right tabular-nums outline-none ${
                changed ? "font-semibold" : ""
              }`}
            />
            <span className="text-xs text-muted">{currency}</span>
          </label>
        </li>
      );
    }

    if (mode === "order") {
      return (
        <li key={item.id} className="flex items-center gap-3 px-4 py-2.5">
          {name}
          <MoveButtons
            label={item.name}
            canUp={index > 0}
            canDown={index < group.services.length - 1}
            onMove={(delta) => moveService(group.key, index, delta)}
          />
        </li>
      );
    }

    const selected = editing?.kind === "edit" && editing.id === item.id;
    return (
      <li key={item.id}>
        <button
          type="button"
          aria-current={selected ? "true" : undefined}
          onClick={() => openEditor({ kind: "edit", id: item.id })}
          className={`flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-accent-muted/10 ${
            selected ? "bg-accent-muted/15 shadow-[inset_3px_0_0_var(--accent)]" : ""
          }`}
        >
          {name}
          <span className="shrink-0 font-semibold tabular-nums">
            {displayPrice(item.price)}
          </span>
          <span aria-hidden className="shrink-0 text-muted">
            ›
          </span>
        </button>
      </li>
    );
  };

  const groupHeader = (group: ServiceGroup, index: number) => {
    if (!hasTypes) return null;
    const category = group.category;
    if (category && renaming?.id === category.id) {
      return (
        <div className="mb-2 grid gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={renaming.name}
              onChange={(event) =>
                setRenaming({ id: category.id, name: event.target.value })
              }
              aria-label="Ime tipa"
              autoFocus
              className="min-w-0 flex-1 basis-40 rounded-xl border border-accent-muted/30 bg-background px-3 py-2"
            />
            <SaveButton onClick={handleRename} className={smallButton} />
            <button type="button" onClick={closeTypeForms} className={smallButton}>
              Odustani
            </button>
            <button
              type="button"
              onClick={() =>
                setPendingRemoval({ kind: "category", id: category.id })
              }
              className="rounded-full px-2 py-1.5 text-sm text-danger transition hover:underline"
            >
              Obriši tip
            </button>
          </div>
          {typeError ? (
            <p role="alert" className="text-sm text-danger">
              {typeError}
            </p>
          ) : null}
        </div>
      );
    }
    const typeCount = groups.filter((item) => item.category).length;
    return (
      <div className="mb-2 flex min-h-9 items-center gap-2 px-1">
        <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          {group.name}
          <span className="font-normal normal-case tracking-normal">
            {" "}
            · {group.services.length}
          </span>
        </h2>
        <span className="ml-auto" />
        {mode === "view" && category && !searching ? (
          <button
            type="button"
            onClick={() => {
              closeTypeForms();
              setRenaming({ id: category.id, name: category.name });
            }}
            className="text-sm text-muted underline underline-offset-4 transition hover:text-accent-text"
          >
            Preimenuj
          </button>
        ) : null}
        {mode === "order" && category ? (
          <MoveButtons
            label={`Tip ${group.name}`}
            canUp={index > 0}
            canDown={index < typeCount - 1}
            onMove={(delta) => moveGroup(index, delta)}
          />
        ) : null}
      </div>
    );
  };

  const priceCount = changedPrices.length;
  const priceMessage =
    priceCount === 0
      ? "Nijedna cena još nije izmenjena"
      : countWord(
          priceCount,
          `Izmenjena je ${priceCount} cena — još nije sačuvana`,
          `Izmenjene su ${priceCount} cene — još nisu sačuvane`,
          `Izmenjeno je ${priceCount} cena — još nije sačuvano`,
        );

  const summary = [
    `${services.length} ${countWord(services.length, "usluga", "usluge", "usluga")}`,
    hasTypes
      ? `${categories.length} ${countWord(categories.length, "tip", "tipa", "tipova")}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <AdminPageFrame>
      <div
        className={
          editing
            ? "lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-5"
            : ""
        }
      >
        <div className={`grid gap-4 ${editing ? "hidden lg:grid" : ""}`}>
          <div>
            <h1 className="text-2xl font-semibold md:text-3xl">Usluge</h1>
            <p className="mt-1 text-sm text-muted">{summary}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              disabled={mode === "order"}
              placeholder="Pretraži usluge"
              aria-label="Pretraži usluge"
              className="min-w-0 flex-1 basis-44 rounded-full border border-accent-muted/30 bg-background px-4 py-2 text-sm disabled:opacity-40"
            />
            <button
              type="button"
              onClick={startPrices}
              disabled={mode !== "view"}
              className={ghostButton}
            >
              Promeni cene
            </button>
            <button
              type="button"
              onClick={startOrder}
              disabled={mode !== "view"}
              className={ghostButton}
            >
              Promeni redosled
            </button>
            <button
              type="button"
              onClick={() => openEditor({ kind: "new", category: "" })}
              disabled={mode !== "view"}
              className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover disabled:opacity-40"
            >
              + Nova usluga
            </button>
          </div>

          {mode === "prices" ? (
            <div className="grid gap-2">
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-accent bg-accent-tint px-4 py-3 text-sm">
                <p className="min-w-0 flex-1 basis-56">
                  <span className="font-semibold">Menjate cene.</span> Upišite
                  novu cenu pored usluge.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    changeAllPrices((amount, currency) =>
                      raiseAmount(amount, 10, currency),
                    )
                  }
                  className={smallButton}
                >
                  +10% svima
                </button>
                <button
                  type="button"
                  onClick={() => changeAllPrices(roundAmount)}
                  className={smallButton}
                >
                  {onlyDinars ? "Zaokruži na 100" : "Zaokruži"}
                </button>
              </div>
              {skipped > 0 ? (
                <p className="px-1 text-sm text-muted">
                  {countWord(
                    skipped,
                    `${skipped} cena nije promenjena`,
                    `${skipped} cene nisu promenjene`,
                    `${skipped} cena nije promenjeno`,
                  )}
                  , jer nije upisana kao običan broj.
                </p>
              ) : null}
            </div>
          ) : null}

          {mode === "order" ? (
            <p className="rounded-2xl border border-accent bg-accent-tint px-4 py-3 text-sm">
              <span className="font-semibold">Menjate redosled.</span>{" "}
              Strelicama pomerite usluge
              {hasTypes ? " i tipove" : ""}; tim redom ih vide i klijenti.
            </p>
          ) : null}

          {mode === "view" ? (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-accent-muted/20 bg-background px-4 py-2.5">
              <p className="text-sm text-muted">Klijent pri zakazivanju bira</p>
              <SegmentedControl
                label="Broj usluga koji klijent bira"
                value={allowMultiService ? "more" : "one"}
                options={[
                  { id: "one", label: "Jednu uslugu" },
                  { id: "more", label: "Više usluga" },
                ]}
                onChange={(id) => void handleAllowMultiService(id === "more")}
              />
            </div>
          ) : null}

          {notice && mode === "view" ? (
            <p role="alert" className="text-sm text-danger">
              {notice}
            </p>
          ) : null}

          {shownGroups.map((group, index) => (
            <section key={group.key || "bez-tipa"}>
              {groupHeader(group, index)}
              <ul className={listClass}>
                {group.services.map((item, serviceIndex) =>
                  serviceRow(group, item, serviceIndex),
                )}
                {group.services.length === 0 ? (
                  <li className="px-4 py-3 text-sm text-muted">
                    Još nema usluga u ovom tipu.
                  </li>
                ) : null}
                {mode === "view" && hasTypes && !searching ? (
                  <li>
                    <button
                      type="button"
                      onClick={() =>
                        openEditor({
                          kind: "new",
                          category: group.category?.name ?? "",
                        })
                      }
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-muted transition hover:bg-accent-muted/10 hover:text-accent-text"
                    >
                      <span
                        aria-hidden
                        className="flex size-5 items-center justify-center rounded-full border border-current leading-none"
                      >
                        +
                      </span>
                      {group.category
                        ? `Dodaj uslugu u „${group.name}”`
                        : "Dodaj uslugu bez tipa"}
                    </button>
                  </li>
                ) : null}
              </ul>
            </section>
          ))}

          {searching && shownGroups.length === 0 ? (
            <p className="rounded-xl border border-accent-muted/20 p-4 text-sm text-muted">
              Nema usluge sa tim nazivom.
            </p>
          ) : null}

          {mode === "view" && !searching ? (
            <div className="grid gap-2">
              {newType === null ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      closeTypeForms();
                      setNewType("");
                    }}
                    className="rounded-full border border-dashed border-accent-muted/60 px-4 py-2 text-sm transition hover:border-accent"
                  >
                    + Novi tip
                  </button>
                  {hasTypes ? null : (
                    <p className="min-w-0 flex-1 basis-60 text-sm text-muted">
                      Tipovi dele usluge na grupe (npr. Muško i Žensko, Nokti i
                      Tretmani). Ako radite jednu vrstu usluga, nisu potrebni.
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newType}
                    onChange={(event) => setNewType(event.target.value)}
                    placeholder="Ime tipa"
                    aria-label="Ime novog tipa"
                    autoFocus
                    className="min-w-0 flex-1 basis-40 rounded-xl border border-accent-muted/30 bg-background px-3 py-2"
                  />
                  <SaveButton onClick={handleAddType} className={smallButton} />
                  <button
                    type="button"
                    onClick={closeTypeForms}
                    className={smallButton}
                  >
                    Odustani
                  </button>
                </div>
              )}
              {typeError && renaming === null ? (
                <p role="alert" className="text-sm text-danger">
                  {typeError}
                </p>
              ) : null}
            </div>
          ) : null}

          {mode === "view" && !searching ? (
            <ArchivedList
              title="Arhivirane usluge"
              items={archived}
              onRestore={handleRestoreService}
            />
          ) : null}

          {mode === "prices" ? (
            <UnsavedBar message={priceMessage} error={notice}>
              <button
                type="button"
                onClick={leaveMode}
                className={unsavedBarGhostButton}
              >
                {priceCount > 0 ? "Odbaci" : "Zatvori"}
              </button>
              {priceCount > 0 ? (
                <SaveButton
                  onClick={savePrices}
                  className={unsavedBarPrimaryButton}
                />
              ) : null}
            </UnsavedBar>
          ) : null}

          {mode === "order" ? (
            <UnsavedBar
              message={
                orderChanged
                  ? "Redosled je izmenjen — još nije sačuvan"
                  : "Redosled još nije izmenjen"
              }
              error={notice}
            >
              <button
                type="button"
                onClick={leaveMode}
                className={unsavedBarGhostButton}
              >
                {orderChanged ? "Odbaci" : "Zatvori"}
              </button>
              {orderChanged ? (
                <SaveButton
                  onClick={saveOrder}
                  className={unsavedBarPrimaryButton}
                />
              ) : null}
            </UnsavedBar>
          ) : null}
        </div>

        {editing ? (
          <aside className="lg:sticky lg:top-6">
            <ServiceEditor
              key={editing.kind === "edit" ? editing.id : `new:${editing.category}`}
              service={editedService}
              initialCategory={editing.kind === "new" ? editing.category : ""}
              categories={categories}
              error={editorError}
              onSaved={(saved) => {
                setServices((current) =>
                  current.map((item) => (item.id === saved.id ? saved : item)),
                );
                closeEditor();
              }}
              onCreated={(created) => {
                setServices((current) => [...current, created]);
                closeEditor();
              }}
              onClose={closeEditor}
              onRequestArchive={
                editing.kind === "edit"
                  ? () => setPendingRemoval({ kind: "service", id: editing.id })
                  : undefined
              }
            />
          </aside>
        ) : null}
      </div>

      {pendingRemoval ? (
        <ConfirmCancelModal
          {...REMOVAL_TEXT[pendingRemoval.kind]}
          onConfirm={() =>
            pendingRemoval.kind === "category"
              ? handleDeleteCategory(pendingRemoval.id)
              : handleArchiveService(pendingRemoval.id)
          }
          onClose={() => setPendingRemoval(null)}
        />
      ) : null}
    </AdminPageFrame>
  );
}
