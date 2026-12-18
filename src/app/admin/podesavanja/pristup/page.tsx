import { getSettingsAdmin } from "@/app/admin/actions/settings";
import { SalonAccessSettings } from "@/components/SalonAccessSettings";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SettingsLoadError, SettingsSubpage } from "../settings-subpage";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSettingsAdmin);
  return (
    <SettingsSubpage title="Pristup i obaveštenja">
      {!data ? (
        <SettingsLoadError message={error} />
      ) : data.access ? (
        <div className="max-w-xl">
          <SalonAccessSettings access={data.access} />
        </div>
      ) : (
        <p className="text-sm text-muted">
          Lozinka i Telegram se podešavaju na sajtu salona, ne na demo sajtu.
        </p>
      )}
    </SettingsSubpage>
  );
}
