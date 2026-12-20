import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { preloadSalonFonts } from "@/app/site-fonts";
import { AdminPageTransition } from "@/components/AdminPageTransition";
import { AdminShell } from "@/components/AdminShell";
import { RootTheme, themeColorFor } from "@/components/RootTheme";
import { getAdminNavPendingCount } from "@/app/admin/actions/appointments";
import { getAdminNavEventsCount } from "@/app/admin/actions/events";
import { getAdminNavStatus } from "@/app/admin/actions/nav";
import { getAdminSession } from "@/app/admin/actions/session";
import { fetchPublicSiteAppearance } from "@/lib/site-appearance";
import { fontCssVars } from "@/lib/fonts";
import { MARKETING_SITE_URL } from "@/lib/marketing";
import { getSiteWorkspace, isStraySalonHost } from "@/lib/tenant";
import { themeCssVars } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export async function generateViewport(): Promise<Viewport> {
  const { theme } = await fetchPublicSiteAppearance();
  return { themeColor: themeColorFor(theme, "admin") };
}

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // A subdomain no salon owns has no admin to show.
  if (isStraySalonHost(await getSiteWorkspace())) redirect(MARKETING_SITE_URL);

  // One round of reads. Without a session the nav status resolves to its
  // empty value on its own, so it does not have to wait for the session.
  const [appearance, session, pendingCount, eventsCount, navStatus] =
    await Promise.all([
      fetchPublicSiteAppearance(),
      getAdminSession(),
      getAdminNavPendingCount(),
      getAdminNavEventsCount(),
      getAdminNavStatus(),
    ]);
  preloadSalonFonts(appearance.headingFont, appearance.bodyFont);

  return (
    <div
      id="appearance-root"
      // Phones get the plain card colour the desktop panel has; the accent
      // glow only frames that panel on wide screens.
      className="min-h-dvh bg-surface text-foreground lg:bg-[radial-gradient(circle_at_top_right,var(--glow)_0%,var(--background)_45%)]"
      style={{
        ...themeCssVars(appearance.theme),
        ...fontCssVars(appearance.headingFont, appearance.bodyFont),
      }}
    >
      <RootTheme theme={appearance.theme} variant="admin" />
      {session.authenticated ? (
        <AdminShell
          pendingCount={pendingCount}
          eventsCount={eventsCount}
          navStatus={navStatus}
          isDemo={session.isDemo}
        >
          <AdminPageTransition>{children}</AdminPageTransition>
        </AdminShell>
      ) : (
        <AdminPageTransition>{children}</AdminPageTransition>
      )}
    </div>
  );
}
