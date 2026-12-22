import { getServicesAdmin } from "@/app/admin/actions/services";
import { loadAdminPageData } from "@/lib/load-page-data";
import { ServicesPage } from "./services-page";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getServicesAdmin);
  return (
    <ServicesPage
      initialServices={data?.services}
      initialArchived={data?.archivedServices}
      initialCategories={data?.categories}
      initialAllowMultiService={data?.allowMultiService}
      initialPromoServiceIds={data?.promoServiceIds}
      loadError={error}
    />
  );
}
