import { getSettingsAdmin } from "@/app/admin/actions/settings";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SettingsLoadError, SettingsSubpage } from "../settings-subpage";
import { SlotRulesSection } from "./slot-rules-section";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSettingsAdmin);
  return (
    <SettingsSubpage
      title="Pravila zakazivanja"
      subtitle="Važe za ono što klijenti zakazuju sami. Vi i dalje upisujete termin kad god želite."
    >
      {data ? (
        <SlotRulesSection initial={data.slotRules} />
      ) : (
        <SettingsLoadError message={error} />
      )}
    </SettingsSubpage>
  );
}
