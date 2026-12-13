import { getSiteAdmin } from "@/app/admin/actions/site";
import { loadAdminPageData } from "@/lib/load-page-data";
import { SitePage } from "./site-page";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getSiteAdmin);
  return <SitePage initial={data} loadError={error} />;
}
