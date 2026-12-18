import { getEmployeesOverview } from "@/app/admin/actions/employees";
import { loadAdminPageData } from "@/lib/load-page-data";
import { EmployeesPage } from "./employees-page";

export default async function Page() {
  const { data, error } = await loadAdminPageData(getEmployeesOverview);
  return <EmployeesPage initial={data} loadError={error} />;
}
