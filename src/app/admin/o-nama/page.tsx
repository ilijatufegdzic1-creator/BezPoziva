import { getAboutPageAdmin } from "@/app/admin/actions/about";
import { loadAdminPageData } from "@/lib/load-page-data";
import { AboutAdminPage } from "./about-page";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getAboutPageAdmin);
  return <AboutAdminPage initial={data} loadError={error} />;
}
