import { getSettingsAdmin } from "@/app/admin/actions/settings";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SettingsLoadError, SettingsSubpage } from "../settings-subpage";
import { StaffAccessSection } from "./staff-access-section";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSettingsAdmin);
  return (
    <SettingsSubpage
      title="Zaposleni i pristup"
      subtitle="Šta zaposleni vide i smeju na svojoj stranici. Važi za sve u salonu."
    >
      {data ? (
        <StaffAccessSection initial={data.staffPermissions} />
      ) : (
        <SettingsLoadError message={error} />
      )}
    </SettingsSubpage>
  );
}
