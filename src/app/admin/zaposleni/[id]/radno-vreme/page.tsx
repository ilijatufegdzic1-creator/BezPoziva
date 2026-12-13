import { getEmployeeHours } from "@/app/admin/actions/employees";
import { loadAdminPageData } from "@/lib/load-page-data";
import { EmployeeHoursPage } from "./employee-hours-page";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { data, error } = await loadAdminPageData(() => getEmployeeHours(id));
  return <EmployeeHoursPage employeeId={id} initial={data} loadError={error} />;
}
