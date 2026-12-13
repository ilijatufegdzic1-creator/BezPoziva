import { getPendingReservations } from "@/app/admin/actions/appointments";
import { loadAdminPageData } from "@/lib/load-page-data";
import { PendingReservationsPage } from "./pending-page";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getPendingReservations);
  return <PendingReservationsPage initial={data} loadError={error} />;
}
