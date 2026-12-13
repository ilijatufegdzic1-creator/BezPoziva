import { redirect } from "next/navigation";
import {
  getWeekStats,
  listAdminEmployees,
  type WeekStats,
} from "@/app/admin/actions/stats";
import { isAdminAuthenticated } from "@/lib/admin-session";
import { StatsPage } from "./stats-page";

export default async function Page() {
  const authed = await isAdminAuthenticated();
  if (!authed) redirect("/admin");

  let stats: WeekStats | null = null;
  let loadError = "";
  let employees: { id: string; name: string }[] = [];
  try {
    const [weekStats, staff] = await Promise.all([
      getWeekStats({ range: "7" }),
      listAdminEmployees(),
    ]);
    stats = weekStats;
    employees = staff;
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Greška pri učitavanju.";
    try {
      employees = await listAdminEmployees();
    } catch {
      employees = [];
    }
  }
  return (
    <StatsPage stats={stats} loadError={loadError} employees={employees} />
  );
}
