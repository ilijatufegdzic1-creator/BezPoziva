import { getEmployeeAppointments } from "@/app/admin/actions/appointments";
import { loadAdminPageData } from "@/lib/load-page-data";
import { EmployeeAppointmentsPage } from "./employee-appointments-page";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { data, error } = await loadAdminPageData(() =>
    getEmployeeAppointments(id),
  );
  return (
    <EmployeeAppointmentsPage employeeId={id} initial={data} loadError={error} />
  );
}
