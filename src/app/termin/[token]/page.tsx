import type { Viewport } from "next";
import { cache } from "react";
import { themeColorFor } from "@/components/RootTheme";
import { SalonFrame } from "@/components/SalonFrame";
import { ManageAppointmentPage } from "@/app/termin/[token]/manage-page";
import { reportError } from "@/lib/report-error";
import {
  fetchPublicSiteAppearance,
  fetchSiteAppearanceByWorkspace,
} from "@/lib/site-appearance";
import { loadManagedAppointment } from "@/lib/managed-appointment";

type PageProps = {
  params: Promise<{ token: string }>;
};

/**
 * The appointment and its salon in one lookup: the appearance is read by the
 * salon id the appointment row carries, from the cached site settings. A link
 * to no appointment still belongs to a salon: the one whose address it is on.
 */
const loadManagePage = cache(async (token: string) => {
  try {
    const result = await loadManagedAppointment(token);
    const appearance = result.ok
      ? await fetchSiteAppearanceByWorkspace(result.workspaceId)
      : await fetchPublicSiteAppearance();
    return { result, appearance };
  } catch (error) {
    reportError("[termin] load", error);
    return {
      result: { ok: false as const, error: "Greška pri učitavanju." },
      appearance: await fetchPublicSiteAppearance(),
    };
  }
});

export async function generateViewport({
  params,
}: PageProps): Promise<Viewport> {
  const { token } = await params;
  const { appearance } = await loadManagePage(token);
  return { themeColor: themeColorFor(appearance.theme) };
}

export default async function ManageTerminPage({ params }: PageProps) {
  const { token } = await params;
  const { result, appearance } = await loadManagePage(token);

  return (
    <SalonFrame appearance={appearance}>
      <ManageAppointmentPage
        token={token}
        initial={result.ok ? result.appointment : null}
        initialError={result.ok ? "" : result.error}
        salonName={appearance.salonName}
        salonPhone={appearance.contactPhone}
      />
    </SalonFrame>
  );
}
