import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  getClientsPage,
  getLoyaltySettings,
  type ClientSummary,
} from "@/app/admin/actions/clients";
import { isAdminAuthenticated } from "@/lib/admin-session";
import type { LoyaltySettings } from "@/lib/loyalty";
import { ClientsPage } from "./clients-page";

export default async function Page() {
  const authed = await isAdminAuthenticated();
  if (!authed) redirect("/admin");

  let clients: ClientSummary[] = [];
  let hasMore = false;
  let loyalty: LoyaltySettings | null = null;
  let loadError = "";
  try {
    const [page, settings] = await Promise.all([
      getClientsPage({ query: "", offset: 0 }),
      getLoyaltySettings(),
    ]);
    clients = page.clients;
    hasMore = page.hasMore;
    loyalty = settings;
  } catch (error) {
    loadError =
      error instanceof Error ? error.message : "Greška pri učitavanju.";
  }
  // The page reads its open tab from the address (useSearchParams), which
  // Next wants inside a Suspense boundary.
  return (
    <Suspense>
      <ClientsPage
        clients={clients}
        hasMore={hasMore}
        loyalty={loyalty}
        loadError={loadError}
      />
    </Suspense>
  );
}
