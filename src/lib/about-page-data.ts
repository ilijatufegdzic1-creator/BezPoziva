import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import {
  type AboutEmployee,
  type AboutImage,
  type AboutPageData,
} from "@/lib/about-page";
import { hoursFromRows } from "@/lib/booking";
import { cachedForWorkspace } from "@/lib/public-cache";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicWorkspaceId } from "@/lib/workspace";
import { siteAssetUrl } from "@/lib/theme";

const emptyAbout = (): AboutPageData => ({
  salonName: "",
  aboutText: "",
  aboutVisible: true,
  aboutTeamVisible: true,
  contactPhone: "",
  address: "",
  salonHours: [],
  images: [],
  employees: [],
});

const mapAboutImage = (
  row: { id: string; path: string; sort_order: number },
  supabaseUrl: string,
): AboutImage => ({
  id: row.id,
  path: row.path,
  sortOrder: row.sort_order,
  url: siteAssetUrl(row.path, supabaseUrl) ?? "",
});

const mapAboutEmployee = (
  row: {
    id: string;
    name: string;
    about_bio?: string | null;
    photo_path?: string | null;
  },
  supabaseUrl: string,
): AboutEmployee => {
  const photoPath = row.photo_path ?? null;
  return {
    id: row.id,
    name: row.name,
    aboutBio: (row.about_bio ?? "").trim(),
    photoPath,
    photoUrl: siteAssetUrl(photoPath, supabaseUrl),
  };
};

/** Throws on a failed query, so an error is never stored in the cache. */
const loadAboutPage = async (workspaceId: string): Promise<AboutPageData> => {
      const client = createAdminClient();
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
      const [
        { data: settings, error: settingsError },
        { data: images, error: imagesError },
        { data: employees, error: employeesError },
        { data: hoursRows, error: hoursError },
      ] = await Promise.all([
        client
          .from("site_settings")
          .select(
            "salon_name, about_text, about_visible, about_team_visible, contact_phone, address, updated_at",
          )
          .eq("workspace_id", workspaceId)
          .maybeSingle(),
        client
          .from("site_about_images")
          .select("id, path, sort_order")
          .eq("workspace_id", workspaceId)
          .order("sort_order")
          .order("created_at"),
        client
          .from("employees")
          .select("id, name, about_bio, photo_path")
          .eq("workspace_id", workspaceId)
          .is("archived_at", null)
          .order("created_at"),
        client
          .from("salon_hours")
          .select("day, enabled, start_time, end_time, break_start, break_end")
          .eq("workspace_id", workspaceId),
      ]);
      const failed = settingsError ?? imagesError ?? employeesError ?? hoursError;
      if (failed) throw new Error(failed.message);
      return {
        salonName: (settings?.salon_name as string | null)?.trim() ?? "",
        aboutText: (settings?.about_text as string | null)?.trim() ?? "",
        aboutVisible: settings?.about_visible !== false,
        aboutTeamVisible: settings?.about_team_visible !== false,
        contactPhone: (settings?.contact_phone as string | null)?.trim() ?? "",
        address: (settings?.address as string | null)?.trim() ?? "",
        salonHours: hoursFromRows(hoursRows ?? []),
        images: (images ?? []).map((row) =>
          mapAboutImage(
            {
              id: row.id as string,
              path: row.path as string,
              sort_order: row.sort_order as number,
            },
            supabaseUrl,
          ),
        ),
        employees: (employees ?? []).map((row) =>
          mapAboutEmployee(
            {
              id: row.id as string,
              name: row.name as string,
              about_bio: row.about_bio as string | null,
              photo_path: row.photo_path as string | null,
            },
            supabaseUrl,
          ),
        ),
      };
};

/**
 * Uncached read for the admin editor. Admin actions return this right after a
 * write, before the cache tag is expired, so they must not read the cache.
 */
export const fetchAboutPageFresh = async (
  workspaceId: string,
): Promise<AboutPageData> => {
  try {
    return await loadAboutPage(workspaceId);
  } catch (error) {
    reportError("[about page] read", error);
    return emptyAbout();
  }
};

export const fetchAboutPageByWorkspace = cache(
  async (workspaceId: string): Promise<AboutPageData> => {
    try {
      return await cachedForWorkspace("about-page", workspaceId, () =>
        loadAboutPage(workspaceId),
      );
    } catch (error) {
      reportError("[about page] read", error);
      return emptyAbout();
    }
  },
);

export const fetchPublicAboutPage = cache(async (): Promise<AboutPageData> => {
  try {
    return await fetchAboutPageByWorkspace(await getPublicWorkspaceId());
  } catch (error) {
    unstable_rethrow(error);
    reportError("[about page] salon", error);
    return emptyAbout();
  }
});
