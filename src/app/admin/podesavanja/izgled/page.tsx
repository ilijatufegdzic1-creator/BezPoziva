import { getSiteAdmin } from "@/app/admin/actions/site";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SettingsLoadError, SettingsSubpage } from "../settings-subpage";
import { AppearancePanel } from "./appearance-panel";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSiteAdmin);
  return (
    <SettingsSubpage
      wide
      title="Izgled"
      subtitle="Izaberi gotov stil ili podesi fontove, boje i početnu sliku po svojoj želji."
    >
      {data ? (
        <AppearancePanel initial={data.appearance} />
      ) : (
        <SettingsLoadError message={error} />
      )}
    </SettingsSubpage>
  );
}
