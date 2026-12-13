import { redirect } from "next/navigation";
import { getAdminSession } from "@/app/admin/actions/session";
import { AdminDashboard } from "@/app/admin/admin-dashboard";

export default async function Page() {
  const session = await getAdminSession();
  if (session.authenticated) {
    redirect("/admin/termini");
  }

  return <AdminDashboard initialSession={session} />;
}
