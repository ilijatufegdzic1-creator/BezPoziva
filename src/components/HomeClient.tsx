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
import { errorText, ShownError } from "@/lib/error-text";
import { lockPageScroll, unlockPageScroll } from "@/lib/page-scroll-lock";
import type { BookingPreselect } from "@/lib/rebook";
import { useBackStep } from "@/lib/use-back-step";

type Screen = "landing" | "booking";
type Direction = "forward" | "back";

type HomeClientProps = {
  snapshot: BookingSnapshot;
  loadError?: string;
  startBooking?: boolean;
  preselect?: BookingPreselect | null;
};

export function HomeClient({
  snapshot,
  loadError: initialError = "",
  startBooking = false,
  preselect = null,
}: HomeClientProps) {
  const [screen, setScreen] = useState<Screen>(
    startBooking && !snapshot.bookingPausedMessage ? "booking" : "landing",
  );
  const [direction, setDirection] = useState<Direction>("forward");
  const [data, setData] = useState(snapshot);
  const [loadError, setLoadError] = useState(initialError);
  const [refreshing, setRefreshing] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  // 0 until busy slots have been read at least once: the landing page comes
  // without them, and slots must never be worked out from an empty list.
  const freshAt = useRef(0);

  const loadSnapshot = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await getBookingSnapshot();
      setData(next);
      if (next.availabilityLoaded) freshAt.current = Date.now();
      setLoadError("");
    } catch (error) {
      setLoadError(
        errorText(error, "Greška pri učitavanju."),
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
      setData((current) => ({ ...current, ...next, availabilityLoaded: true }));
      freshAt.current = Date.now();
      setLoadError("");
    } catch (error) {
      setLoadError(
        errorText(error, "Greška pri učitavanju."),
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
    if (snapshot.availabilityLoaded) freshAt.current = Date.now();
    recordVisit();
    // Once the page is idle: the booking flow's code, and the busy slots the
    // landing page came without, so tapping "Rezerviši" waits for neither.
    const prefetch = () => {
      void loadBookingFlow().catch(() => {});
      if (freshAt.current === 0 && !snapshot.bookingPausedMessage) {
        void refreshAvailability();
      }
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(prefetch, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(prefetch, 1500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, for the snapshot the page was rendered with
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
      throw new ShownError(result.error);
    }
    // The success screen does not need fresh slots, so do not wait for them.
    void refreshAvailability();
    return { confirmed: result.confirmed };
  };

  const openOffer = useCallback(() => setOfferOpen(true), []);
  const closeOffer = useCallback(() => setOfferOpen(false), []);
  useBackStep(offerOpen, closeOffer);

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
            address={data.address}
            todayLine={data.todayLine}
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
            slotRules={data.slotRules}
            instagramUrl={data.instagramUrl}
            loyalty={data.loyalty}
            onCreateAppointment={handleCreateAppointment}
            onVisitDays={() => ensureFresh()}
            onSelectDay={() => ensureFresh()}
            onRefreshSlots={() => refreshAvailability()}
            refreshing={refreshing || !data.availabilityLoaded}
            onExit={() => goTo("landing", "back")}
            onOpenOffer={data.isDemo ? openOffer : undefined}
            preselect={preselect}
            demo={data.isDemo}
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
