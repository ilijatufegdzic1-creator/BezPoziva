import { getSalonEventsPage } from "@/app/admin/actions/events";
import { loadAdminPageData } from "@/lib/load-page-data";
import { EventsPage } from "./events-page";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSalonEventsPage);
  return <EventsPage initial={data} loadError={error} />;
}
