import type { Metadata } from "next";
import { publicFontVariableClass } from "@/app/site-fonts";
import { AdminFontScope } from "@/components/AdminFontScope";
import { AdminPageTransition } from "@/components/AdminPageTransition";
import { AdminShell } from "@/components/AdminShell";
import { getAdminNavPendingCount } from "@/app/admin/actions/appointments";
import { getAdminSession } from "@/app/admin/actions/session";
import { fetchPublicSiteAppearance } from "@/lib/site-appearance";
import { fontCssVars } from "@/lib/fonts";
import { themeCssVars } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [appearance, session, pendingCount] = await Promise.all([
    fetchPublicSiteAppearance(),
    getAdminSession(),
    getAdminNavPendingCount(),
  ]);

  return (
    <AdminFontScope
      className={publicFontVariableClass(
        appearance.headingFont,
        appearance.bodyFont,
      )}
    >
      <div
        id="appearance-root"
        className="min-h-dvh bg-[radial-gradient(circle_at_top_right,var(--glow)_0%,var(--background)_45%)] text-foreground"
        style={{
          ...themeCssVars(appearance.theme),
          ...fontCssVars(appearance.headingFont, appearance.bodyFont),
        }}
      >
        {session.authenticated ? (
          <AdminShell pendingCount={pendingCount}>
            <AdminPageTransition>{children}</AdminPageTransition>
          </AdminShell>
        ) : (
          <AdminPageTransition>{children}</AdminPageTransition>
        )}
      </div>
    </AdminFontScope>
  );
}
