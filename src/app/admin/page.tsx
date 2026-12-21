import { redirect } from "next/navigation";
import { getAdminSession } from "@/app/admin/actions/session";
import { AdminDashboard } from "@/app/admin/admin-dashboard";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ lozinka?: string }>;
}) {
  const session = await getAdminSession();
  if (session.authenticated) {
    redirect("/admin/termini");
  }
  // A demo's admin is open to look around: a visitor walks in as a guest.
  // `?lozinka=1` keeps the form reachable, for the owner's password.
  if (session.openDemo && !(await searchParams).lozinka) {
    redirect("/ulaz/demo");
  }

  return <AdminDashboard initialSession={session} />;
}
