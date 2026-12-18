import { cache } from "react";
import {
  LOYALTY_SETTINGS_COLUMNS,
  type LoyaltySettingsRow,
} from "@/lib/loyalty";
import { presetHeroForColors } from "@/lib/appearance-presets";
import { cachedForWorkspace } from "@/lib/public-cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicWorkspaceId } from "@/lib/workspace";
import {
  DEFAULT_BODY_FONT,
  DEFAULT_HEADING_FONT,
  resolveBodyFont,
  resolveHeadingFont,
} from "@/lib/fonts";
import {
  hasPromoContent,
  isPromoActive,
  mapPromoDealRows,
  normalizeDateKey,
  type PromoDeal,
} from "@/lib/booking";
import {
  DEFAULT_ACCENT,
  DEFAULT_BACKGROUND,
  deriveTheme,
  promoPublicUrl,
  siteAssetUrl,
  normalizeHex,
  type ThemeColors,
} from "@/lib/theme";

export const SITE_SETTINGS_PUBLIC_COLUMNS =
  "background, accent, hero_path, heading_font, body_font, promo_path, promo_text, promo_expires_on, promo_paused, contact_phone, address, salon_name, allow_multi_service, about_visible, updated_at";

export const SITE_SETTINGS_ADMIN_COLUMNS = `${SITE_SETTINGS_PUBLIC_COLUMNS}, contact_email`;

export type SiteAppearance = {
  background: string;
  accent: string;
  heroUrl: string;
  heroPath: string | null;
  headingFont: string;
  bodyFont: string;
  promoPath: string | null;
  promoUrl: string | null;
  promoText: string;
  promoDeals: PromoDeal[];
  promoExpiresOn: string | null;
  /** Clients see it now: it has content, is not past its date and is not paused. */
  promoActive: boolean;
  /** The owner switched it off; it stays saved. */
  promoPaused: boolean;
  hasPromo: boolean;
  contactPhone: string;
  address: string;
  salonName: string;
  contactEmail: string;
  allowMultiService: boolean;
  aboutVisible: boolean;
  theme: ThemeColors;
};

export const appearanceFromRow = (
  row?: {
    background?: string | null;
    accent?: string | null;
    hero_path?: string | null;
    heading_font?: string | null;
    body_font?: string | null;
    promo_path?: string | null;
    promo_text?: string | null;
    promo_expires_on?: string | null;
    promo_paused?: boolean | null;
    contact_phone?: string | null;
    address?: string | null;
    salon_name?: string | null;
    contact_email?: string | null;
    allow_multi_service?: boolean | null;
    about_visible?: boolean | null;
    updated_at?: string | null;
  } | null,
  deals: PromoDeal[] = [],
): SiteAppearance => {
  const background = normalizeHex(row?.background ?? "") ?? DEFAULT_BACKGROUND;
  const accent = normalizeHex(row?.accent ?? "") ?? DEFAULT_ACCENT;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const promoPath = row?.promo_path ?? null;
  const promoText = row?.promo_text?.trim() ?? "";
  const promoExpiresOn = normalizeDateKey(row?.promo_expires_on);
  const promo = {
    path: promoPath,
    text: promoText,
    deals,
    expiresOn: promoExpiresOn,
  };

  return {
    background,
    accent,
    heroPath: row?.hero_path ?? null,
    heroUrl:
      siteAssetUrl(row?.hero_path, supabaseUrl) ??
      presetHeroForColors(background, accent),
    headingFont: resolveHeadingFont(row?.heading_font ?? DEFAULT_HEADING_FONT),
    bodyFont: resolveBodyFont(row?.body_font ?? DEFAULT_BODY_FONT),
    promoPath,
    promoUrl: promoPublicUrl(promoPath, supabaseUrl),
    promoText,
    promoDeals: deals,
    promoExpiresOn,
    promoActive: row?.promo_paused !== true && isPromoActive(promo),
    promoPaused: row?.promo_paused === true,
    hasPromo: hasPromoContent(promo),
    contactPhone: row?.contact_phone?.trim() ?? "",
    address: row?.address?.trim() ?? "",
    salonName: row?.salon_name?.trim() ?? "",
    contactEmail: row?.contact_email?.trim() ?? "",
    allowMultiService: row?.allow_multi_service !== false,
    aboutVisible: row?.about_visible !== false,
    theme: deriveTheme(background, accent),
  };
};

/**
 * Raw public site_settings row (appearance and loyalty columns) plus promo
 * deals, cached per workspace. Date-dependent flags such as "promo active"
 * are derived after reading, never cached.
 */
export const fetchPublicSiteRows = cache((workspaceId: string) =>
  cachedForWorkspace("site-settings", workspaceId, async () => {
    const client = createAdminClient();
    const [{ data, error }, { data: dealRows, error: dealError }] =
      await Promise.all([
        client
          .from("site_settings")
          .select(`${SITE_SETTINGS_PUBLIC_COLUMNS}, ${LOYALTY_SETTINGS_COLUMNS}`)
          .eq("workspace_id", workspaceId)
          .maybeSingle(),
        client
          .from("promo_deals")
          .select("service_id, price, weekdays")
          .eq("workspace_id", workspaceId),
      ]);
    if (error) throw new Error(error.message);
    if (dealError) throw new Error(dealError.message);
    return {
      settings: data as
        | (Parameters<typeof appearanceFromRow>[0] & LoyaltySettingsRow)
        | null,
      dealRows: dealRows ?? [],
    };
  }),
);

export const fetchSiteAppearanceByWorkspace = cache(async (
  workspaceId: string,
): Promise<SiteAppearance> => {
  try {
    const { settings, dealRows } = await fetchPublicSiteRows(workspaceId);
    return appearanceFromRow(settings, mapPromoDealRows(dealRows));
  } catch {
    return appearanceFromRow(null);
  }
});

export const fetchPublicSiteAppearance = cache(async (): Promise<SiteAppearance> => {
  try {
    return fetchSiteAppearanceByWorkspace(await getPublicWorkspaceId());
  } catch {
    return appearanceFromRow(null);
  }
});
