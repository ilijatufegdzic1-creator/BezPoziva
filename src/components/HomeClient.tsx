"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createAppointment,
  getBookingAvailability,
  getBookingSnapshot,
  type BookingSnapshot,
} from "@/app/booking-actions";
import dynamic from "next/dynamic";
import { AnimatedView } from "@/components/AnimatedView";
import { LandingView } from "@/components/LandingView";

// The booking flow and the offer modal are not needed for the first paint, so
// they load in their own chunks. The flow is prefetched once the page is idle
// (see below), so tapping "Rezerviši" does not wait for the download.
const loadBookingFlow = () =>
  import("@/components/BookingFlow").then((mod) => mod.BookingFlow);
const BookingFlow = dynamic(loadBookingFlow, {
  loading: () => <div className="h-dvh bg-background" />,
});
const OfferModal = dynamic(() =>
  import("@/components/OfferModal").then((mod) => mod.OfferModal),
);

const recordVisit = () => {
  try {
    // A plain request, not a Server Action: actions from one page run one at
    // a time, so a slow visit write would hold up the first slot refresh.
    void fetch("/api/visit", {
      method: "POST",
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => {});
  } catch {
    // Visit tracking must never break the page.
  }
};
import { type Appointment } from "@/lib/booking";
import { lockPageScroll, unlockPageScroll } from "@/lib/page-scroll-lock";

type Screen = "landing" | "booking";
type Direction = "forward" | "back";

type HomeClientProps = {
  snapshot: BookingSnapshot;
  loadError?: string;
  startBooking?: boolean;
};

export function HomeClient({
  snapshot,
  loadError: initialError = "",
  startBooking = false,
}: HomeClientProps) {
  const [screen, setScreen] = useState<Screen>(
    startBooking && !snapshot.bookingPausedMessage ? "booking" : "landing",
  );
  const [direction, setDirection] = useState<Direction>("forward");
  const [data, setData] = useState(snapshot);
  const [loadError, setLoadError] = useState(initialError);
  const [refreshing, setRefreshing] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const freshAt = useRef(0);

  const loadSnapshot = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await getBookingSnapshot();
      setData(next);
      freshAt.current = Date.now();
      setLoadError("");
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Greška pri učitavanju.",
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Slots only depend on busy intervals and closed days, so refreshing them
  // skips services, staff and appearance, which do not change mid-booking.
  const refreshAvailability = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await getBookingAvailability();
      setData((current) => ({ ...current, ...next }));
      freshAt.current = Date.now();
      setLoadError("");
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Greška pri učitavanju.",
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  const ensureFresh = useCallback(async () => {
    if (Date.now() - freshAt.current < 30_000) return;
    await refreshAvailability();
  }, [refreshAvailability]);

  useEffect(() => {
    freshAt.current = Date.now();
    recordVisit();
    const prefetch = () => void loadBookingFlow().catch(() => {});
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(prefetch, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(prefetch, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    lockPageScroll();
    return () => {
      unlockPageScroll();
    };
  }, []);

  const goTo = (next: Screen, dir: Direction) => {
    setDirection(dir);
    setScreen(next);
  };

  const handleCreateAppointment = async (
    appointment: Appointment,
    options: { website: string },
  ) => {
    const result = await createAppointment({
      id: appointment.id,
      clientName: appointment.clientName,
      phone: appointment.phone,
      email: appointment.email,
      serviceId: appointment.serviceId,
      serviceIds: appointment.serviceIds,
      staffId: appointment.staffId,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      note: appointment.note,
      website: options.website,
    });
    if (!result.ok) {
      throw new Error(result.error);
    }
    // The success screen does not need fresh slots, so do not wait for them.
    void refreshAvailability();
  };

  const openOffer = useCallback(() => setOfferOpen(true), []);
  const closeOffer = useCallback(() => setOfferOpen(false), []);

  return (
    <>
      <AnimatedView viewKey={screen} direction={direction}>
        {screen === "landing" ? (
          <LandingView
            heroUrl={data.heroUrl}
            salonName={data.salonName}
            aboutVisible={data.aboutVisible}
            pausedMessage={data.bookingPausedMessage}
            contactPhone={data.contactPhone}
            onReserve={() => {
              void ensureFresh();
              goTo("booking", "forward");
            }}
          />
        ) : null}

        {screen === "booking" && !data.bookingPausedMessage ? (
          <BookingFlow
            services={data.services}
            employees={data.employees}
            appointments={data.appointments}
            closedDays={data.closedDays}
            salonName={data.salonName}
            promoUrl={data.promoUrl}
            promoText={data.promoText}
            promoDeals={data.promoDeals}
            promoActive={data.promoActive}
            contactPhone={data.contactPhone}
            address={data.address}
            allowMultiService={data.allowMultiService}
            loyalty={data.loyalty}
            onCreateAppointment={handleCreateAppointment}
            onVisitDays={() => ensureFresh()}
            onSelectDay={() => ensureFresh()}
            onRefreshSlots={() => refreshAvailability()}
            refreshing={refreshing}
            onExit={() => goTo("landing", "back")}
            onOpenOffer={data.isDemo ? openOffer : undefined}
          />
        ) : null}

        {loadError ? (
          <div className="fixed bottom-4 left-1/2 z-40 flex max-w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 items-center gap-2 rounded-full border border-danger/30 bg-surface px-3 py-2 text-xs text-danger shadow-lg">
            <p className="min-w-0 flex-1 truncate">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadSnapshot()}
              disabled={refreshing}
              className="shrink-0 rounded-full border border-danger/40 px-2.5 py-1 font-medium transition hover:bg-danger/15 disabled:opacity-50"
            >
              {refreshing ? "…" : "Pokušaj ponovo"}
            </button>
            <button
              type="button"
              aria-label="Zatvori"
              onClick={() => setLoadError("")}
              className="shrink-0 rounded-full px-1.5 py-0.5 text-danger/80 transition hover:bg-danger/15 hover:text-danger"
            >
              ×
            </button>
          </div>
        ) : null}
      </AnimatedView>
      {offerOpen ? <OfferModal onClose={closeOffer} variant="public" /> : null}
    </>
  );
}
