import { getSettingsAdmin } from "@/app/admin/actions/settings";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SettingsPage } from "./settings-page";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSettingsAdmin);
  return <SettingsPage initial={data} loadError={error} />;
}
