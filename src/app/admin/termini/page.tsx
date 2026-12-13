import { getReservationsCalendar } from "@/app/admin/actions/appointments";
import { loadAdminPageData } from "@/lib/load-page-data";
import { ReservationsPage } from "./reservations-page";

export default async function Page() {
  const { data, error } = await loadAdminPageData(() => getReservationsCalendar());
  return <ReservationsPage initial={data} loadError={error} />;
}
