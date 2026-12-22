import type { Metadata, Viewport } from "next";
import { cache } from "react";
import { preloadSalonFonts } from "@/app/site-fonts";
import { RootTheme, themeColorFor } from "@/components/RootTheme";
import { fontCssVars } from "@/lib/fonts";
import { reportError } from "@/lib/report-error";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";
import { getEmployees } from "@/lib/admin/catalog";
import { loadStaffHome } from "@/lib/staff/data";
import { type StaffScope, staffScope } from "@/lib/staff/scope";
import { getSiteWorkspace } from "@/lib/tenant";
import { themeCssVars } from "@/lib/theme";
import { PreviewBar } from "./preview-bar";
import { StaffApp } from "./staff-app";

export const metadata: Metadata = {
  title: "Moj raspored",
  robots: { index: false, follow: false },
};

type PageProps = {
  searchParams: Promise<{ link?: string }>;
};

/**
 * The signed-in employee's page and their salon's look, in one lookup per
 * request. Without a live link there is no employee, only the salon this
 * host belongs to.
 */
const loadPage = cache(async () => {
  let scope: StaffScope | null = null;
  try {
    scope = await staffScope();
  } catch {
    // No link, or one the owner took away.
  }
  const workspaceId = scope?.workspaceId ?? (await getSiteWorkspace()).id;
  const [appearance, home, team] = await Promise.all([
    fetchSiteAppearanceByWorkspace(workspaceId),
    scope
      ? loadStaffHome(scope).catch((error: unknown) => {
          reportError("[tim] load", error);
          return null;
        })
      : null,
    scope?.preview ? getEmployees(workspaceId) : null,
  ]);
  return {
    appearance,
    home,
    signedIn: Boolean(scope),
    /** Set while the admin is looking at the page as one of these. */
    preview:
      scope && team ? { employeeId: scope.employeeId, employees: team } : null,
  };
});

export async function generateViewport(): Promise<Viewport> {
  const { appearance } = await loadPage();
  return { themeColor: themeColorFor(appearance.theme) };
}

export default async function StaffPage({ searchParams }: PageProps) {
  const [{ appearance, home, signedIn, preview }, { link }] = await Promise.all([
    loadPage(),
    searchParams,
  ]);
  preloadSalonFonts(appearance.headingFont, appearance.bodyFont);

  return (
    <div
      id="appearance-root"
      className="flex min-h-full flex-1 flex-col bg-[radial-gradient(circle_at_top_right,var(--glow)_0%,var(--background)_45%)]"
      style={{
        ...themeCssVars(appearance.theme),
        ...fontCssVars(appearance.headingFont, appearance.bodyFont),
      }}
    >
      <RootTheme theme={appearance.theme} />
      {preview ? (
        <PreviewBar
          employeeId={preview.employeeId}
          employees={preview.employees.map(({ id, name }) => ({ id, name }))}
        />
      ) : null}
      {home ? (
        <StaffApp
          key={home.employee.id}
          initial={home}
          preview={Boolean(preview)}
        />
      ) : (
        <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-6 py-10 text-foreground">
          <p className="font-display text-sm tracking-[0.25em] text-accent-text">
            {appearance.salonName.trim() || "Salon"}
          </p>
          <h1 className="mt-3 font-display text-2xl font-semibold">
            {signedIn
              ? "Raspored trenutno ne može da se učita"
              : link === "nevazeci"
                ? "Link više ne važi"
                : "Ulaz za zaposlene"}
          </h1>
          <p className="mt-3 text-sm text-muted">
            {signedIn
              ? "Pokušajte ponovo za koji trenutak."
              : "Na ovu stranicu se ulazi ličnim linkom. Zatražite ga od vlasnika salona."}
          </p>
        </main>
      )}
    </div>
  );
}
