import { preloadSalonFonts } from "@/app/site-fonts";
import { ManageAppointmentPage } from "@/app/termin/[token]/manage-page";
import { fontCssVars } from "@/lib/fonts";
import {
  appearanceFromRow,
  fetchSiteAppearanceByWorkspace,
} from "@/lib/site-appearance";
import { loadManagedAppointment } from "@/lib/managed-appointment";
import { themeCssVars } from "@/lib/theme";

type PageProps = {
  params: Promise<{ token: string }>;
};

/**
 * The appointment and its salon in one lookup: the appearance is read by the
 * salon id the appointment row carries, from the cached site settings.
 */
const loadManagePage = async (token: string) => {
  try {
    const result = await loadManagedAppointment(token);
    const appearance = result.ok
      ? await fetchSiteAppearanceByWorkspace(result.workspaceId)
      : appearanceFromRow(null);
    return { result, appearance };
  } catch (error) {
    console.error("[termin] load", error);
    return {
      result: { ok: false as const, error: "Greška pri učitavanju." },
      appearance: appearanceFromRow(null),
    };
  }
};

export default async function ManageTerminPage({ params }: PageProps) {
  const { token } = await params;
  const { result, appearance } = await loadManagePage(token);
  preloadSalonFonts(appearance.headingFont, appearance.bodyFont);

  return (
    <div
      id="appearance-root"
      className={`flex min-h-full flex-1 flex-col bg-[radial-gradient(circle_at_top_right,var(--glow)_0%,var(--background)_45%)]`}
      style={{
        ...themeCssVars(appearance.theme),
        ...fontCssVars(appearance.headingFont, appearance.bodyFont),
      }}
    >
      <ManageAppointmentPage
        token={token}
        initial={result.ok ? result.appointment : null}
        initialError={result.ok ? "" : result.error}
      />
    </div>
  );
}
