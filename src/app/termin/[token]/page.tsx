import { publicFontVariableClass } from "@/app/site-fonts";
import { getManagedAppointment } from "@/app/termin/actions";
import { ManageAppointmentPage } from "@/app/termin/[token]/manage-page";
import { fontCssVars } from "@/lib/fonts";
import {
  appearanceFromRow,
  fetchSiteAppearanceByWorkspace,
} from "@/lib/site-appearance";
import { createAdminClient } from "@/lib/supabase/admin";
import { themeCssVars } from "@/lib/theme";

type PageProps = {
  params: Promise<{ token: string }>;
};

const appearanceForManageToken = async (token: string) => {
  const normalized = token.trim();
  if (!normalized) return appearanceFromRow(null);
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("appointments")
      .select("workspace_id")
      .eq("manage_token", normalized)
      .maybeSingle();
    if (error || !data?.workspace_id) return appearanceFromRow(null);
    return fetchSiteAppearanceByWorkspace(data.workspace_id as string);
  } catch {
    return appearanceFromRow(null);
  }
};

export default async function ManageTerminPage({ params }: PageProps) {
  const { token } = await params;
  const [result, appearance] = await Promise.all([
    getManagedAppointment(token),
    appearanceForManageToken(token),
  ]);

  return (
    <div
      id="appearance-root"
      className={`${publicFontVariableClass(appearance.headingFont, appearance.bodyFont)} flex min-h-full flex-1 flex-col bg-[radial-gradient(circle_at_top_right,var(--glow)_0%,var(--background)_45%)]`}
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
