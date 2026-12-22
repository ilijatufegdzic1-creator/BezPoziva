"use server";

import {
  MAX_ABOUT_BIO,
  MAX_ABOUT_IMAGES,
  MAX_ABOUT_TEXT,
} from "@/lib/about-page";
import { fetchAboutPageFresh } from "@/lib/about-page-data";
import {
  adminScope,
  adminWriteScope,
} from "@/lib/admin/scope";
import { mimeExtension } from "@/lib/admin/catalog";
import { IMAGE_FAILED, refused, REMOVE_FAILED } from "@/lib/refused";
import { reportError } from "@/lib/report-error";
import {
  HERO_MIME_TYPES,
  MAX_HERO_BYTES,
  SITE_ASSETS_BUCKET,
} from "@/lib/theme";
import { versionedAssetName, workspaceAssetPath } from "@/lib/workspace";

export const getAboutPageAdmin = async () => {
  const { workspaceId } = await adminScope();
  return fetchAboutPageFresh(workspaceId);
};

export const setAboutPageVisible = async (visible: boolean) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const { error } = await supabase
    .from("site_settings")
    .update({
      about_visible: visible,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);
  if (error) return refused("[about] setAboutPageVisible", error);
  return { ok: true as const, data: await fetchAboutPageFresh(workspaceId) };
};

export const setAboutTeamVisible = async (visible: boolean) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const { error } = await supabase
    .from("site_settings")
    .update({
      about_team_visible: visible,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);
  if (error) return refused("[about] setAboutTeamVisible", error);
  return { ok: true as const, data: await fetchAboutPageFresh(workspaceId) };
};

export const saveAboutText = async (aboutText: string) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const next = aboutText.trim();
  if (next.length > MAX_ABOUT_TEXT) {
    return {
      ok: false as const,
      error: `Tekst može imati najviše ${MAX_ABOUT_TEXT} karaktera.`,
    };
  }
  const { error } = await supabase
    .from("site_settings")
    .update({ about_text: next, updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  if (error) return refused("[about] saveAboutText", error);
  return { ok: true as const, data: await fetchAboutPageFresh(workspaceId) };
};

export const uploadAboutImage = async (formData: FormData) => {
  const { supabase, workspaceId } = await adminWriteScope();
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

  const { count, error: countError } = await supabase
    .from("site_about_images")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId);
  if (countError) return refused("[about] uploadAboutImage", countError);
  if ((count ?? 0) >= MAX_ABOUT_IMAGES) {
    return {
      ok: false as const,
      error: `Možete dodati najviše ${MAX_ABOUT_IMAGES} slika.`,
    };
  }

  const id = crypto.randomUUID();
  const path = workspaceAssetPath(workspaceId, `about-${id}.${extension}`);
  const bytes = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .upload(path, bytes, { upsert: true, contentType: file.type });
  if (uploadError) return refused("[about] uploadAboutImage", uploadError, IMAGE_FAILED);

  const { data: last, error: lastError } = await supabase
    .from("site_about_images")
    .select("sort_order")
    .eq("workspace_id", workspaceId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) reportError("[about] last image", lastError);
  const sortOrder = ((last?.sort_order as number | undefined) ?? -1) + 1;

  const { error } = await supabase.from("site_about_images").insert({
    id,
    workspace_id: workspaceId,
    path,
    sort_order: sortOrder,
  });
  if (error) {
    await supabase.storage.from(SITE_ASSETS_BUCKET).remove([path]);
    return refused("[about] uploadAboutImage", error);
  }

  await supabase
    .from("site_settings")
    .update({ updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  return { ok: true as const, data: await fetchAboutPageFresh(workspaceId) };
};

export const deleteAboutImage = async (imageId: string) => {
  const { supabase, workspaceId } = await adminWriteScope();
  const { data: row, error: loadError } = await supabase
    .from("site_about_images")
    .select("id, path")
    .eq("id", imageId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (loadError) return refused("[about] deleteAboutImage", loadError, REMOVE_FAILED);
  if (!row) return { ok: false as const, error: "Slika nije pronađena." };

  const { error } = await supabase
    .from("site_about_images")
    .delete()
    .eq("id", imageId)
    .eq("workspace_id", workspaceId);
  if (error) return refused("[about] deleteAboutImage", error, REMOVE_FAILED);

  if (row.path) {
    await supabase.storage.from(SITE_ASSETS_BUCKET).remove([row.path as string]);
  }
  await supabase
    .from("site_settings")
    .update({ updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  return { ok: true as const, data: await fetchAboutPageFresh(workspaceId) };
};

export const saveEmployeeAbout = async (employeeId: string, aboutBio: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const id = remapEmployee(employeeId);
  const next = aboutBio.trim();
  if (next.length > MAX_ABOUT_BIO) {
    return {
      ok: false as const,
      error: `Tekst može imati najviše ${MAX_ABOUT_BIO} karaktera.`,
    };
  }
  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("id")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (employeeError) return refused("[about] employee", employeeError);
  if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };

  const { error } = await supabase
    .from("employees")
    .update({ about_bio: next })
    .eq("id", id)
    .eq("workspace_id", workspaceId);
  if (error) return refused("[about] saveEmployeeAbout", error);

  await supabase
    .from("site_settings")
    .update({ updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  return { ok: true as const, data: await fetchAboutPageFresh(workspaceId) };
};

export const uploadEmployeeAboutPhoto = async (
  employeeId: string,
  formData: FormData,
) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const id = remapEmployee(employeeId);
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

  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("id, photo_path")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (employeeError) return refused("[about] employee", employeeError);
  if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };

  const path = workspaceAssetPath(
    workspaceId,
    versionedAssetName(`employee-${id}`, extension),
  );
  const bytes = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .upload(path, bytes, { upsert: true, contentType: file.type });
  if (uploadError) return refused("[about] uploadEmployeeAboutPhoto", uploadError, IMAGE_FAILED);

  const { error } = await supabase
    .from("employees")
    .update({ photo_path: path })
    .eq("id", id)
    .eq("workspace_id", workspaceId);
  if (error) return refused("[about] uploadEmployeeAboutPhoto", error);

  const previous = (employee.photo_path as string | null) ?? null;
  if (previous && previous !== path) {
    await supabase.storage.from(SITE_ASSETS_BUCKET).remove([previous]);
  }

  await supabase
    .from("site_settings")
    .update({ updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  return { ok: true as const, data: await fetchAboutPageFresh(workspaceId) };
};

export const clearEmployeeAboutPhoto = async (employeeId: string) => {
  const { supabase, workspaceId, remapEmployee } = await adminWriteScope();
  const id = remapEmployee(employeeId);
  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .select("id, photo_path")
    .eq("id", id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (employeeError) return refused("[about] employee", employeeError);
  if (!employee) return { ok: false as const, error: "Nepoznat zaposleni." };

  const previous = (employee.photo_path as string | null) ?? null;
  const { error } = await supabase
    .from("employees")
    .update({ photo_path: null })
    .eq("id", id)
    .eq("workspace_id", workspaceId);
  if (error) return refused("[about] clearEmployeeAboutPhoto", error, REMOVE_FAILED);
  if (previous) {
    await supabase.storage.from(SITE_ASSETS_BUCKET).remove([previous]);
  }

  await supabase
    .from("site_settings")
    .update({ updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  return { ok: true as const, data: await fetchAboutPageFresh(workspaceId) };
};
