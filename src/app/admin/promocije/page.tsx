import { Suspense } from "react";
import { getSiteAdmin } from "@/app/admin/actions/site";
import { todayInSalon } from "@/lib/booking";
import { loadAdminPageData } from "@/lib/load-page-data";
import { PromoPage } from "./promo-page";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSiteAdmin);
  return (
    // The page reads the step from the address (?korak=2).
    <Suspense>
      <PromoPage initial={data} loadError={error} today={todayInSalon()} />
    </Suspense>
  );
}
