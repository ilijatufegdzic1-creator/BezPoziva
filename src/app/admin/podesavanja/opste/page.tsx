import { getSettingsAdmin } from "@/app/admin/actions/settings";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SettingsLoadError, SettingsSubpage } from "../settings-subpage";
import { ContactForm } from "./contact-form";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSettingsAdmin);
  return (
    <SettingsSubpage
      title="Opšte informacije"
      subtitle="Naziv i kontakt koje klijenti vide na sajtu i u porukama."
    >
      {data ? (
        <ContactForm initial={data.contact} />
      ) : (
        <SettingsLoadError message={error} />
      )}
    </SettingsSubpage>
  );
}
