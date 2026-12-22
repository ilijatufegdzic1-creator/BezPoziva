import { Suspense } from "react";
import { redirect, unstable_rethrow } from "next/navigation";
import {
  getBookingRules,
  getClientsPage,
  getLoyaltySettings,
  type ClientSummary,
} from "@/app/admin/actions/clients";
import { isAdminAuthenticated } from "@/lib/admin-session";
import type { BookingRules } from "@/lib/booking-rules";
import type { LoyaltySettings } from "@/lib/loyalty";
import { ClientsPage } from "./clients-page";
import { LOAD_FAILED } from "@/lib/refused";
import { reportError } from "@/lib/report-error";

export default async function Page() {
  const authed = await isAdminAuthenticated();
  if (!authed) redirect("/admin");

  let clients: ClientSummary[] = [];
  let hasMore = false;
  let loyalty: LoyaltySettings | null = null;
  let rules: BookingRules | null = null;
  let loadError = "";
  try {
    const [page, settings, bookingRules] = await Promise.all([
      getClientsPage({ query: "", offset: 0 }),
      getLoyaltySettings(),
      getBookingRules(),
    ]);
    clients = page.clients;
    hasMore = page.hasMore;
    loyalty = settings;
    rules = bookingRules;
  } catch (error) {
    unstable_rethrow(error);
    reportError("[page] klijenti", error);
    loadError = LOAD_FAILED;
  }
  // The page reads its open tab from the address (useSearchParams), which
  // Next wants inside a Suspense boundary.
  return (
    <Suspense>
      <ClientsPage
        clients={clients}
        hasMore={hasMore}
        loyalty={loyalty}
        rules={rules}
        loadError={loadError}
      />
    </Suspense>
  );
}
