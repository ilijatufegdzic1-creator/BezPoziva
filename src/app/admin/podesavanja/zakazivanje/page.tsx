import { getSettingsAdmin } from "@/app/admin/actions/settings";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SettingsLoadError, SettingsSubpage } from "../settings-subpage";
import { RulesSection } from "./rules-section";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSettingsAdmin);
  return (
    <SettingsSubpage
      title="Pravila zakazivanja"
      subtitle="Svako pravilo ima svoj prekidač i važi čim ga uključite."
    >
      {data ? (
        <RulesSection initial={data.bookingRules} />
      ) : (
        <SettingsLoadError message={error} />
      )}
    </SettingsSubpage>
  );
}
