import { getSettingsAdmin } from "@/app/admin/actions/settings";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SettingsLoadError, SettingsSubpage } from "../settings-subpage";
import { ReviewsSection } from "./reviews-section";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSettingsAdmin);
  return (
    <SettingsSubpage title="Ocene zaposlenih">
      {data ? (
        <ReviewsSection
          initial={data.reviews}
          sendsEmail={data.isOwner && !data.isDemo}
        />
      ) : (
        <SettingsLoadError message={error} />
      )}
    </SettingsSubpage>
  );
}
