"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getClientsPage,
  redeemLoyaltyReward,
  type ClientSort,
  type ClientSummary,
} from "@/app/admin/actions/clients";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AdminSkeleton } from "@/components/AdminSkeleton";
import { BusyButton } from "@/components/BusyButton";
import { LoyaltySettingsCard } from "@/components/LoyaltySettingsCard";
import type { ClientLoyalty, LoyaltySettings } from "@/lib/loyalty";

const SEARCH_DEBOUNCE_MS = 300;

const daysWord = (n: number) => {
  const abs = Math.abs(n);
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod10 === 1 && mod100 !== 11) return "dan";
  return "dana";
};

const avgBookingLabel = (avgDays: number | null) => {
  if (avgDays == null) return "Prosek zakazivanja: —";
  if (avgDays <= 0) return "Prosek zakazivanja: isti dan";
  if (avgDays === 1) return "Prosek zakazivanja: svaki dan";
  return `Prosek zakazivanja: svakih ${avgDays} ${daysWord(avgDays)}`;
};

const daysSinceLabel = (days: number) => {
  if (days <= 0) return "Od poslednjeg termina: danas";
  return `Od poslednjeg termina: ${days} ${daysWord(days)}`;
};

const loadMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Greška pri učitavanju.";

const sortButtonClass = (active: boolean) =>
  `rounded-lg border px-3 py-1.5 text-sm transition ${
    active
      ? "border-accent bg-accent-muted/20 text-foreground"
      : "border-accent-muted/40 text-muted hover:bg-accent-muted/20 hover:text-foreground"
  }`;

export function ClientsPage({
  clients = [],
  hasMore = false,
  loyalty = null,
  loadError = "",
}: {
  clients: ClientSummary[];
  hasMore: boolean;
  loyalty?: LoyaltySettings | null;
  loadError?: string;
}) {
  const [query, setQuery] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [sort, setSort] = useState<ClientSort>("recent");
  const [loyaltyEnabled, setLoyaltyEnabled] = useState(
    loyalty?.enabled ?? false,
  );
  const [list, setList] = useState(clients);
  const [more, setMore] = useState(hasMore);
  const [error, setError] = useState(loadError);
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const requestId = useRef(0);
  const loadingMoreLock = useRef(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const skipInitialSearch = useRef(true);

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

  const updateLoyalty = (phone: string, next: ClientLoyalty | null) => {
    setList((current) =>
      current.map((item) =>
        item.phone === phone ? { ...item, loyalty: next } : item,
      ),
    );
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

  const pendingSearch = query.trim() !== searchQuery;
  const showSkeleton = pendingSearch || searching;
  const emptyBrowse = !showSkeleton && list.length === 0 && searchQuery === "";
  const emptySearch = !showSkeleton && list.length === 0 && searchQuery !== "";

  return (
    <AdminPageFrame title="Klijenti">
      {loyalty ? (
        <div className="mb-6">
          <LoyaltySettingsCard
            initial={loyalty}
            onSaved={handleLoyaltySaved}
          />
        </div>
      ) : null}
      <div className="relative">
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
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ime ili broj telefona"
          autoComplete="off"
          className="w-full rounded-xl border border-accent-muted/30 bg-background py-3 pl-10 pr-3"
        />
      </div>
      {loyaltyEnabled ? (
        <div
          className="mt-3 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Sortiranje klijenata"
        >
          <span className="text-sm text-muted">Sortiraj:</span>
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
      <p className="mt-3 text-sm text-muted">
        U slučaju da je neko koristio drugačija imena pri popunjavanju zahteva
        za rezervacije, grupiše se po broju telefona.
      </p>

      <div className="mt-6" aria-busy={showSkeleton || loadingMore}>
        {showSkeleton ? (
          <AdminSkeleton rows={6} />
        ) : error && list.length === 0 ? (
          <p className="rounded-xl border bg-surface border-accent-muted/20 p-3 text-sm text-danger">
            {error}
          </p>
        ) : emptyBrowse ? (
          <p className="rounded-xl border bg-surface border-accent-muted/20 p-3 text-sm text-muted">
            Nema još klijenata.
          </p>
        ) : emptySearch ? (
          <p className="rounded-xl border bg-surface border-accent-muted/20 p-3 text-sm text-muted">
            Nema klijenata za tu pretragu.
          </p>
        ) : (
          <ul className="grid gap-2">
            {list.map((item) => (
              <ClientCard
                key={item.phone}
                item={item}
                onLoyaltyChange={updateLoyalty}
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
    </AdminPageFrame>
  );
}

function ClientChevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden
      className={`mt-0.5 h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`}
    >
      <path
        d="M5 7.5 10 12.5 15 7.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LoyaltyStamps({ loyalty }: { loyalty: ClientLoyalty }) {
  const filled = loyalty.ready ? loyalty.goal : loyalty.points;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
      <span
        className="flex flex-wrap gap-1"
        role="img"
        aria-label={`Pečati ${loyalty.points} od ${loyalty.goal}`}
      >
        {Array.from({ length: loyalty.goal }, (_, index) => (
          <span
            key={index}
            // When the count changes (a reward was used) the stamps follow
            // one after another instead of all at once.
            className={`size-2.5 rounded-full border transition-colors duration-300 motion-reduce:transition-none ${
              index < filled
                ? "border-accent bg-accent"
                : "border-accent-muted/50 bg-transparent"
            }`}
            style={{ transitionDelay: `${index * 40}ms` }}
          />
        ))}
      </span>
      <span className="text-xs tabular-nums text-muted">
        {loyalty.points}/{loyalty.goal}
      </span>
    </div>
  );
}

function ClientCard({
  item,
  onLoyaltyChange,
}: {
  item: ClientSummary;
  onLoyaltyChange: (phone: string, loyalty: ClientLoyalty | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [redeemError, setRedeemError] = useState("");
  const loyalty = item.loyalty;

  const handleRedeem = async () => {
    const result = await redeemLoyaltyReward(item.phone);
    if (!result.ok) {
      setRedeemError(result.error);
      return;
    }
    setRedeemError("");
    onLoyaltyChange(item.phone, result.loyalty);
  };

  return (
    <li
      className={`rounded-xl border bg-surface text-sm transition-colors ${
        open ? "border-accent/70" : "border-accent-muted/20"
      }`}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="block w-full px-3 py-2.5 text-left transition hover:bg-accent-muted/10"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 font-medium">{item.names.join(", ")}</p>
          <span className="flex shrink-0 items-center gap-2">
            {loyalty?.ready ? (
              <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-on-accent">
                🎁 Nagrada spremna
              </span>
            ) : null}
            <ClientChevron open={open} />
          </span>
        </div>
        <p className="mt-0.5 text-muted">{item.phone}</p>
        <p className="mt-1 text-xs whitespace-nowrap text-muted lg:text-sm">
          Rezervisao {item.reserved}
          {" · "}
          <span style={{ color: "var(--success)" }}>{item.showedUp} pojavili</span>
          {" · "}
          <span className="text-danger">{item.noShow} nisu</span>
        </p>
        {loyalty ? <LoyaltyStamps loyalty={loyalty} /> : null}
      </button>
      {open ? (
        <div className="border-t border-accent-muted/30 px-3 py-2.5 text-muted">
          {item.emails.length > 0 ? (
            <p>{item.emails.join(", ")}</p>
          ) : null}
          <p className="mt-1">{avgBookingLabel(item.avgDays)}</p>
          <p className="mt-1">{daysSinceLabel(item.daysSinceLast)}</p>
          {item.lastVisit ? (
            <p className="mt-1">
              Poslednja rezervacija: {item.lastVisit.when} ·{" "}
              {item.lastVisit.serviceName}
            </p>
          ) : null}
          {loyalty ? (
            <div className="mt-3 border-t border-accent-muted/30 pt-2.5">
              <p className="font-medium text-foreground">Program lojalnosti</p>
              <p className="mt-1">
                Pečati: {loyalty.points}/{loyalty.goal}
                {" · "}Iskorišćene nagrade: {loyalty.redeemedCount}
              </p>
              {loyalty.lastReward ? (
                <p className="mt-1">
                  Poslednja nagrada: {loyalty.lastReward.when} ·{" "}
                  {loyalty.lastReward.text}
                </p>
              ) : null}
              {loyalty.ready ? (
                <BusyButton
                  onClick={handleRedeem}
                  className="mt-3 rounded-full bg-accent px-4 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
                >
                  Iskoristi nagradu
                </BusyButton>
              ) : null}
              {redeemError ? (
                <p className="mt-2 text-sm text-danger">{redeemError}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
