import { getEmployeeProfile } from "@/app/admin/actions/employees";
import { getWeekStats } from "@/app/admin/actions/stats";
import { todayInSalon } from "@/lib/booking";
import { loadAdminPageData } from "@/lib/load-page-data";
import { reportError } from "@/lib/report-error";
import { EmployeeProfilePage } from "./employee-profile-page";

/** This month's figures; the page still opens when they cannot be read. */
const monthFigures = async (employeeId: string) => {
  const today = todayInSalon();
  try {
    const stats = await getWeekStats({
      from: `${today.slice(0, 8)}01`,
      to: today,
      employeeId,
    });
    return {
      reservations: stats.totalReservations,
      earningsLabel: stats.totalEarningsLabel,
      noShow: stats.noShow,
    };
  } catch (error) {
    reportError("[page] employee month", error);
    return null;
  }
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [{ data, error }, month] = await Promise.all([
    loadAdminPageData(() => getEmployeeProfile(id)),
    monthFigures(id),
  ]);
  return (
    <EmployeeProfilePage
      employeeId={id}
      initial={data}
      month={month}
      loadError={error}
    />
  );
}
