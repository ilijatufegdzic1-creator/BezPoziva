import { getSettingsAdmin } from "@/app/admin/actions/settings";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SettingsLoadError, SettingsSubpage } from "../settings-subpage";
import { GoogleReviewLink } from "./google-review-link";
import { ReviewsSection } from "./reviews-section";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSettingsAdmin);
  return (
    <SettingsSubpage title="Ocene zaposlenih">
      {data ? (
        <div className="grid gap-4">
          <ReviewsSection
            initial={data.reviews}
            sendsEmail={data.isOwner && !data.isDemo}
          />
          <GoogleReviewLink initial={data.googleReviewUrl} />
        </div>
      ) : (
        <SettingsLoadError message={error} />
      )}
    </SettingsSubpage>
  );
}
