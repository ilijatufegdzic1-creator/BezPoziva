import { redirect, unstable_rethrow } from "next/navigation";
import {
  getStatsInsights,
  getWeekStats,
  listAdminEmployees,
  type StatsInsights,
  type WeekStats,
} from "@/app/admin/actions/stats";
import { isAdminAuthenticated } from "@/lib/admin-session";
import { StatsPage } from "./stats-page";
import { LOAD_FAILED } from "@/lib/refused";
import { reportError } from "@/lib/report-error";

export default async function Page() {
  const authed = await isAdminAuthenticated();
  if (!authed) redirect("/admin");

  let stats: WeekStats | null = null;
  let insights: StatsInsights | null = null;
  let loadError = "";
  let employees: { id: string; name: string }[] = [];
  try {
    const [weekStats, staff, weekInsights] = await Promise.all([
      getWeekStats({ range: "7" }),
      listAdminEmployees(),
      // The page works without them: the browser asks again if this fails.
      getStatsInsights({ range: "7" }).catch((error) => {
        reportError("[page] statistika insights", error);
        return null;
      }),
    ]);
    stats = weekStats;
    employees = staff;
    insights = weekInsights;
  } catch (error) {
    unstable_rethrow(error);
    reportError("[page] statistika", error);
    loadError = LOAD_FAILED;
    try {
      employees = await listAdminEmployees();
    } catch {
      employees = [];
    }
  }
  return (
    <StatsPage
      stats={stats}
      insights={insights}
      loadError={loadError}
      employees={employees}
    />
  );
}
