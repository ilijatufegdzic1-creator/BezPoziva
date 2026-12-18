"use server";

import {
  formatPrice,
  normalizeDateKey,
  parsePrice,
} from "@/lib/booking";
import {
  isBodyFont,
  isHeadingFont,
} from "@/lib/fonts";
import { appearancePresetById } from "@/lib/appearance-presets";
import {
  adminScope,
  adminWriteScope,
  revalidateIfCanonical,
} from "@/lib/admin/scope";
import {
  getServices,
  mimeExtension,
  readSiteAppearance,
} from "@/lib/admin/catalog";
import {
  resetGuestWorkspace as resetGuestWorkspaceData,
  versionedAssetName,
  workspaceAssetPath,
} from "@/lib/workspace";
import {
  HERO_MIME_TYPES,
  MAX_HERO_BYTES,
  SITE_ASSETS_BUCKET,
  deriveTheme,
  normalizeHex,
} from "@/lib/theme";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const getSiteAdmin = async () => {
  const { workspaceId, isOwner, isDemo } = await adminScope();
  const [services, appearance] = await Promise.all([
    getServices(workspaceId),
    readSiteAppearance(workspaceId),
  ]);
  return { services, appearance, isOwner, isDemo };
};
export type SiteAdminData = Awaited<ReturnType<typeof getSiteAdmin>>;
export const updateSiteTheme = async (input: {
  background: string;
  accent: string;
  headingFont: string;
  bodyFont: string;
  heroPresetId?: string;
}) => {
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const nextBackground = normalizeHex(input.background);
  const nextAccent = normalizeHex(input.accent);
  if (!nextBackground || !nextAccent) {
    return { ok: false as const, error: "Unesite ispravne hex boje." };
  }
  if (!isHeadingFont(input.headingFont) || !isBodyFont(input.bodyFont)) {
    return { ok: false as const, error: "Nepoznat font." };
  }

  let heroPath: string | undefined;
  let staleHeroPath: string | null = null;
  if (input.heroPresetId) {
    const preset = appearancePresetById(input.heroPresetId);
    if (!preset) {
      return { ok: false as const, error: "Nepoznat preset." };
    }
    const relative = preset.heroSrc.replace(/^\//, "");
    const filePath = path.join(process.cwd(), "public", relative);
    let bytes: Buffer;
    try {
      bytes = await readFile(filePath);
    } catch {
      return { ok: false as const, error: "Preset slika nije pronađena." };
    }
    if (bytes.byteLength > MAX_HERO_BYTES) {
      return { ok: false as const, error: "Slika može imati najviše 2 MB." };
    }

    const current = await readSiteAppearance(workspaceId);
    heroPath = workspaceAssetPath(workspaceId, versionedAssetName("hero", "jpg"));
    const { error: uploadError } = await supabase.storage
      .from(SITE_ASSETS_BUCKET)
      .upload(heroPath, bytes, {
        upsert: true,
        contentType: "image/jpeg",
      });
    if (uploadError) return { ok: false as const, error: uploadError.message };
    if (current.heroPath && current.heroPath !== heroPath) {
      staleHeroPath = current.heroPath;
    }
  }

  const { error } = await supabase
    .from("site_settings")
    .update({
      background: nextBackground,
      accent: nextAccent,
      heading_font: input.headingFont,
      body_font: input.bodyFont,
      ...(heroPath ? { hero_path: heroPath } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);

  if (error) return { ok: false as const, error: error.message };
  // Remove the old file only once nothing points at it.
  if (staleHeroPath) {
    await supabase.storage.from(SITE_ASSETS_BUCKET).remove([staleHeroPath]);
  }
  revalidateIfCanonical(isOwner);
  const appearance = await readSiteAppearance(workspaceId);
  return {
    ok: true as const,
    appearance,
    theme: deriveTheme(nextBackground, nextAccent),
  };
};


export const uploadHeroImage = async (formData: FormData) => {
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false as const, error: "Izaberite sliku." };
  }
  if (file.size > MAX_HERO_BYTES) {
    return { ok: false as const, error: "Slika može imati najviše 2 MB." };
  }
  if (!HERO_MIME_TYPES.includes(file.type as (typeof HERO_MIME_TYPES)[number])) {
    return { ok: false as const, error: "Dozvoljeni formati: JPG, PNG, WEBP, SVG." };
  }

  const extension = mimeExtension(file.type);
  if (!extension) {
    return { ok: false as const, error: "Nepoznat format slike." };
  }

  const current = await readSiteAppearance(workspaceId);
  const path = workspaceAssetPath(workspaceId, versionedAssetName("hero", extension));
  const bytes = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .upload(path, bytes, {
      upsert: true,
      contentType: file.type,
    });

  if (uploadError) return { ok: false as const, error: uploadError.message };

  const { error } = await supabase
    .from("site_settings")
    .update({
      hero_path: path,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);

  if (error) return { ok: false as const, error: error.message };
  if (current.heroPath && current.heroPath !== path) {
    await supabase.storage.from(SITE_ASSETS_BUCKET).remove([current.heroPath]);
  }
  revalidateIfCanonical(isOwner);
  return { ok: true as const, appearance: await readSiteAppearance(workspaceId) };
};
export const savePromo = async (input: {
  text: string;
  expiresOn: string;
  deals: Array<{ serviceId: string; amount: string; weekdays?: number[] }>;
}) => {
  const { supabase, workspaceId, isOwner, remapService } = await adminWriteScope();
  const expiresOn = input.expiresOn.trim();
  const expiryKey = expiresOn ? normalizeDateKey(expiresOn) : null;
  if (expiresOn && !expiryKey) {
    return { ok: false as const, error: "Unesite ispravan rok trajanja." };
  }

  const normalizeWeekdays = (value: number[] | undefined) => {
    if (!value || value.length === 0) return [] as number[];
    return [...new Set(value.map((day) => Number(day)))]
      .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
      .sort((a, b) => a - b);
  };

  const seen = new Set<string>();
  const deals: Array<{ serviceId: string; amount: string; weekdays: number[] }> =
    [];
  for (const deal of input.deals) {
    const serviceId = remapService(deal.serviceId.trim());
    const amount = deal.amount.trim();
    if (!serviceId && !amount) continue;
    if (!serviceId || !amount) {
      return { ok: false as const, error: "Za svaki popust izaberite uslugu i unesite cenu." };
    }
    if (seen.has(serviceId)) {
      return { ok: false as const, error: "Ista usluga ne može biti dva puta." };
    }
    seen.add(serviceId);
    deals.push({
      serviceId,
      amount,
      weekdays: normalizeWeekdays(deal.weekdays),
    });
  }

  const services = await getServices(workspaceId);
  const rows: Array<{
    workspace_id: string;
    service_id: string;
    price: string;
    weekdays: number[];
  }> = [];
  for (const deal of deals) {
    const service = services.find((item) => item.id === deal.serviceId);
    if (!service) {
      return { ok: false as const, error: "Izabrana usluga ne postoji." };
    }
    rows.push({
      workspace_id: workspaceId,
      service_id: deal.serviceId,
      price: formatPrice(deal.amount, parsePrice(service.price).currency),
      weekdays: deal.weekdays,
    });
  }

  const { error } = await supabase
    .from("site_settings")
    .update({
      promo_text: input.text.trim(),
      promo_expires_on: expiryKey,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);

  if (error) return { ok: false as const, error: error.message };

  const { error: clearError } = await supabase
    .from("promo_deals")
    .delete()
    .eq("workspace_id", workspaceId);
  if (clearError) return { ok: false as const, error: clearError.message };

  if (rows.length > 0) {
    const { error: insertError } = await supabase.from("promo_deals").insert(rows);
    if (insertError) return { ok: false as const, error: insertError.message };
  }

  revalidateIfCanonical(isOwner);
  return { ok: true as const, appearance: await readSiteAppearance(workspaceId) };
};

export const deletePromo = async () => {
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const current = await readSiteAppearance(workspaceId);

  if (current.promoPath) {
    await supabase.storage.from(SITE_ASSETS_BUCKET).remove([current.promoPath]);
  }

  const { error: dealsError } = await supabase
    .from("promo_deals")
    .delete()
    .eq("workspace_id", workspaceId);
  if (dealsError) return { ok: false as const, error: dealsError.message };

  const { error } = await supabase
    .from("site_settings")
    .update({
      promo_path: null,
      promo_text: "",
      promo_expires_on: null,
      promo_paused: false,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);

  if (error) return { ok: false as const, error: error.message };
  revalidateIfCanonical(isOwner);
  return { ok: true as const, appearance: await readSiteAppearance(workspaceId) };
};

/** Hides the promotion from clients, or shows it again; nothing is deleted. */
export const setPromoPaused = async (paused: boolean) => {
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const { error } = await supabase
    .from("site_settings")
    .update({
      promo_paused: paused === true,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);
  if (error) return { ok: false as const, error: error.message };
  revalidateIfCanonical(isOwner);
  return { ok: true as const, appearance: await readSiteAppearance(workspaceId) };
};

export const uploadPromoImage = async (formData: FormData) => {
  const { supabase, workspaceId, isOwner } = await adminWriteScope();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false as const, error: "Izaberite sliku." };
  }
  if (file.size > MAX_HERO_BYTES) {
    return { ok: false as const, error: "Slika može imati najviše 2 MB." };
  }
  if (!HERO_MIME_TYPES.includes(file.type as (typeof HERO_MIME_TYPES)[number])) {
    return { ok: false as const, error: "Dozvoljeni formati: JPG, PNG, WEBP, SVG." };
  }

  const extension = mimeExtension(file.type);
  if (!extension) {
    return { ok: false as const, error: "Nepoznat format slike." };
  }

  const current = await readSiteAppearance(workspaceId);
  const path = workspaceAssetPath(workspaceId, versionedAssetName("promo", extension));
  const bytes = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .upload(path, bytes, {
      upsert: true,
      contentType: file.type,
    });

  if (uploadError) return { ok: false as const, error: uploadError.message };

  const { error } = await supabase
    .from("site_settings")
    .update({
      promo_path: path,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);

  if (error) return { ok: false as const, error: error.message };
  if (current.promoPath && current.promoPath !== path) {
    await supabase.storage.from(SITE_ASSETS_BUCKET).remove([current.promoPath]);
  }
  revalidateIfCanonical(isOwner);
  return { ok: true as const, appearance: await readSiteAppearance(workspaceId) };
};
export const restoreGuestDemo = async () => {
  const { isOwner } = await adminScope();
  if (isOwner) {
    return { ok: false as const, error: "Javni default se ne resetuje ovim dugmetom." };
  }
  const workspaceId = await resetGuestWorkspaceData();
  return {
    ok: true as const,
    appearance: await readSiteAppearance(workspaceId),
    isOwner: false,
  };
};
