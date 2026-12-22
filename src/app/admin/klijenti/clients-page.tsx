"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  getClientsPage,
  type ClientSort,
  type ClientSummary,
} from "@/app/admin/actions/clients";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import { LoyaltySettingsCard } from "@/components/LoyaltySettingsCard";
import { PendingLink } from "@/components/PendingLink";
import { SegmentedControl } from "@/components/SegmentedControl";
import type { BookingRules } from "@/lib/booking-rules";
import { errorText } from "@/lib/error-text";
import type { ClientLoyalty, LoyaltySettings } from "@/lib/loyalty";
import { clientCardPath } from "./client-path";
import { RulesSection } from "./rules-section";
import { agoLabel, visitsLine } from "./client-text";
import {
  forgetClientList,
  saveClientList,
  savedClientList,
} from "./list-snapshot";

const SEARCH_DEBOUNCE_MS = 300;

type Tab = "clients" | "loyalty" | "rules";

const TABS: { id: Tab; label: string }[] = [
  { id: "clients", label: "Klijenti" },
  { id: "loyalty", label: "Program lojalnosti" },
  { id: "rules", label: "Pravila" },
];

/**
 * The tab is kept in the address as ?tab=lojalnost or ?tab=pravila; no value
 * means clients.
 */
const TAB_PARAM = "tab";
const TAB_VALUES: Record<Exclude<Tab, "clients">, string> = {
  loyalty: "lojalnost",
  rules: "pravila",
};

const tabFromParam = (value: string | null): Tab =>
  value === TAB_VALUES.loyalty
    ? "loyalty"
    : value === TAB_VALUES.rules
      ? "rules"
      : "clients";

const loadMessage = (error: unknown) =>
  errorText(error, "Greška pri učitavanju.");

const sortButtonClass = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-[13px] transition ${
    active
      ? "border-accent bg-accent-muted/20 text-foreground"
      : "border-accent-muted/40 text-muted hover:bg-accent-muted/20 hover:text-foreground"
  }`;

const noticeClass =
  "rounded-xl border border-accent-muted/20 bg-surface p-3 text-sm";

export function ClientsPage({
  clients = [],
  hasMore = false,
  loyalty = null,
  rules = null,
  loadError = "",
}: {
  clients: ClientSummary[];
  hasMore: boolean;
  loyalty?: LoyaltySettings | null;
  rules?: BookingRules | null;
  loadError?: string;
}) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<Tab>(() =>
    tabFromParam(searchParams.get(TAB_PARAM)),
  );
  // Back from a client's card: the list as it was left.
  const [restored] = useState(savedClientList);
  const [query, setQuery] = useState(restored?.query ?? "");
  const [searchQuery, setSearchQuery] = useState(restored?.query ?? "");
  const [reloadToken, setReloadToken] = useState(0);
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(
    loyalty?.enabled ?? false,
  );
  const [sort, setSort] = useState<ClientSort>(restored?.sort ?? "recent");
  const [list, setList] = useState(restored?.list ?? clients);
  const [more, setMore] = useState(restored?.more ?? hasMore);
  const [error, setError] = useState(restored ? "" : loadError);
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const requestId = useRef(0);
  const loadingMoreLock = useRef(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const skipInitialSearch = useRef(true);
  const searchId = useId();

  // The saved list is for one return only; the next visit starts fresh.
  useEffect(() => {
    forgetClientList();
  }, []);

  const selectTab = (next: Tab) => {
    setTab(next);
    const params = new URLSearchParams(window.location.search);
    if (next === "clients") params.delete(TAB_PARAM);
    else params.set(TAB_PARAM, TAB_VALUES[next]);
    const search = params.toString();
    // Replaces the entry instead of adding one: Back leaves the page, and
    // returning to it (or reloading) opens the tab that was left open.
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${search ? `?${search}` : ""}`,
    );
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(query.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (skipInitialSearch.current) {
      skipInitialSearch.current = false;
      return;
    }
    const id = ++requestId.current;
    loadingMoreLock.current = false;
    setSearching(true);
    setError("");
    void getClientsPage({ query: searchQuery, offset: 0, sort })
      .then((page) => {
        if (id !== requestId.current) return;
        setList(page.clients);
        setMore(page.hasMore);
      })
      .catch((error: unknown) => {
        if (id !== requestId.current) return;
        setError(loadMessage(error));
      })
      .finally(() => {
        if (id !== requestId.current) return;
        setSearching(false);
      });
  }, [searchQuery, reloadToken, sort]);

  const handleLoyaltySaved = (settings: LoyaltySettings) => {
    setLoyaltyEnabled(settings.enabled);
    if (!settings.enabled) setSort("recent");
    setReloadToken((token) => token + 1);
  };

  const loadMore = useCallback(async () => {
    if (!more || searching || loadingMoreLock.current) return;
    loadingMoreLock.current = true;
    setLoadingMore(true);
    const id = requestId.current;
    try {
      const page = await getClientsPage({
        query: searchQuery,
        offset: list.length,
        sort,
      });
      if (id !== requestId.current) return;
      setList((prev) => {
        const seen = new Set(prev.map((item) => item.phone));
        return [
          ...prev,
          ...page.clients.filter((item) => !seen.has(item.phone)),
        ];
      });
      setMore(page.hasMore);
    } catch (error) {
      if (id !== requestId.current) return;
      setError(loadMessage(error));
    } finally {
      if (id === requestId.current) {
        loadingMoreLock.current = false;
        setLoadingMore(false);
      }
    }
  }, [list.length, more, searchQuery, searching, sort]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !more || searching) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMore();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore, more, searching]);

  const rememberList = () => {
    saveClientList({ query: searchQuery, sort, list, more });
  };

  const pendingSearch = query.trim() !== searchQuery;
  const showSkeleton = pendingSearch || searching;
  const emptyBrowse = !showSkeleton && list.length === 0 && searchQuery === "";
  const emptySearch = !showSkeleton && list.length === 0 && searchQuery !== "";

  return (
    <AdminPageFrame title="Klijenti i lojalnost">
      <SegmentedControl
        label="Prikaz"
        options={TABS}
        value={tab}
        onChange={selectTab}
        className="w-full sm:w-auto"
      />

      {/* Both stay mounted, so a search or a half-filled form survives a
          look at the other tab. */}
      <div hidden={tab !== "clients"} className="mt-4">
        <div className="relative">
          <label htmlFor={searchId} className="sr-only">
            Pretraga klijenata
          </label>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted"
          >
            <circle cx="11" cy="11" r="6.25" />
            <path strokeLinecap="round" d="m16.5 16.5 3.75 3.75" />
          </svg>
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ime ili broj telefona"
            autoComplete="off"
            enterKeyHint="search"
            className="w-full rounded-xl border border-accent-muted/30 bg-background py-3 pl-10 pr-3"
          />
        </div>
        {loyaltyEnabled ? (
          <div
            className="mt-3 flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Sortiranje klijenata"
          >
            <span className="text-[13px] text-muted">Sortiraj:</span>
            <button
              type="button"
              aria-pressed={sort === "recent"}
              onClick={() => setSort("recent")}
              className={sortButtonClass(sort === "recent")}
            >
              Poslednji termini
            </button>
            <button
              type="button"
              aria-pressed={sort === "rewards"}
              onClick={() => setSort("rewards")}
              className={sortButtonClass(sort === "rewards")}
            >
              Nagrade
            </button>
          </div>
        ) : null}

        <div className="mt-4" aria-busy={showSkeleton || loadingMore}>
          {showSkeleton ? (
            <AdminSkeleton rows={6} />
          ) : error && list.length === 0 ? (
            <p className={`${noticeClass} text-danger`}>{error}</p>
          ) : emptyBrowse ? (
            <p className={`${noticeClass} text-muted`}>Nema još klijenata.</p>
          ) : emptySearch ? (
            <p className={`${noticeClass} text-muted`}>
              Nema klijenata za tu pretragu.
            </p>
          ) : (
            <ul className="grid gap-2 lg:grid-cols-2">
              {list.map((item) => (
                <ClientListCard
                  key={item.phone}
                  item={item}
                  onOpen={rememberList}
                />
              ))}
            </ul>
          )}
          {!showSkeleton && more ? (
            <div ref={sentinelRef} className="h-8" aria-hidden />
          ) : null}
          {error && list.length > 0 ? (
            <p className="mt-3 text-sm text-danger">{error}</p>
          ) : null}
          {loadingMore ? (
            <p className="mt-3 text-sm text-muted">Učitavanje…</p>
          ) : null}
        </div>

        <p className="mt-4 text-xs text-muted">
          U slučaju da je neko koristio drugačija imena pri popunjavanju
          zahteva za rezervacije, grupiše se po broju telefona.
        </p>
      </div>

      <div hidden={tab !== "loyalty"} className="mt-4">
        {loyalty ? (
          <LoyaltySettingsCard initial={loyalty} onSaved={handleLoyaltySaved} />
        ) : (
          <p className={`${noticeClass} text-danger`}>
            {loadError || "Greška pri učitavanju."}
          </p>
        )}
      </div>

      <div hidden={tab !== "rules"} className="mt-4">
        {rules ? (
          <RulesSection initial={rules} />
        ) : (
          <p className={`${noticeClass} text-danger`}>
            {loadError || "Greška pri učitavanju."}
          </p>
        )}
      </div>
    </AdminPageFrame>
  );
}

function ClientLoyaltyBar({ loyalty }: { loyalty: ClientLoyalty }) {
  const share = Math.min(1, loyalty.points / loyalty.goal);
  return (
    <span className="mt-0.5 flex items-center gap-2.5">
      <span aria-hidden className="text-xs text-muted">
        Pečati
      </span>
      <span
        role="img"
        aria-label={`Pečati: ${loyalty.points} od ${loyalty.goal}`}
        className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-accent-muted/25"
      >
        <span
          className="rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: `${share * 100}%` }}
        />
      </span>
      <span aria-hidden className="text-xs tabular-nums">
        {loyalty.points}/{loyalty.goal}
      </span>
    </span>
  );
}

function ClientListCard({
  item,
  onOpen,
}: {
  item: ClientSummary;
  onOpen: () => void;
}) {
  const loyalty = item.loyalty;
  return (
    <li className="min-w-0">
      <PendingLink
        href={clientCardPath(item.phone)}
        onNavigate={onOpen}
        className="block h-full rounded-xl border border-accent-muted/25 bg-surface px-3.5 py-3 transition hover:border-accent/60 hover:bg-accent-muted/10"
      >
        <span className="flex flex-col gap-1 text-left">
          <span className="flex items-start justify-between gap-2">
            <span className="min-w-0 text-base font-semibold [overflow-wrap:anywhere]">
              {item.names.join(", ")}
            </span>
            {loyalty?.ready ? (
              <span className="mt-0.5 shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-on-accent">
                Nagrada spremna
              </span>
            ) : null}
          </span>
          <span className="text-[13px] text-muted">
            {item.phone}
            {" · "}
            {item.lastVisit.upcoming
              ? `sledeći termin ${item.lastVisit.day}`
              : `poslednji termin ${agoLabel(item.daysSinceLast)}`}
          </span>
          <span className="text-[13px] text-muted">
            {visitsLine(item)}
          </span>
          {loyalty && loyalty.points > 0 ? (
            <ClientLoyaltyBar loyalty={loyalty} />
          ) : null}
        </span>
      </PendingLink>
    </li>
  );
}
