import { cookies } from "next/headers";
import { cache } from "react";
import { getAdminRole } from "@/lib/admin-session";
import { reportError } from "@/lib/report-error";
import { signValue, verifyValue } from "@/lib/signed-cookie";
import { cachedForWorkspace } from "@/lib/public-cache";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getSiteWorkspace,
  HAIR_CANONICAL_WORKSPACE_ID,
  isWorkspaceId,
} from "@/lib/tenant";
import { SITE_ASSETS_BUCKET } from "@/lib/theme";

export const WORKSPACE_COOKIE = "fsdemo_ws";
export const MAX_SANDBOXES = 20;
const WORKSPACE_TOKEN_MAX_AGE = 60 * 60 * 24 * 30;

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};

/**
 * File name that is new on every upload. Public image URLs then change only
 * when the image itself changes, so browsers and the image optimizer can
 * cache each one for a long time.
 */
export const versionedAssetName = (base: string, extension: string) =>
  `${base}-${Date.now().toString(36)}.${extension}`;

export const workspaceAssetPath = (workspaceId: string, fileName: string) =>
  workspaceId === HAIR_CANONICAL_WORKSPACE_ID
    ? fileName
    : `${workspaceId}/${fileName}`;

const readWorkspaceCookie = async () => {
  const value =
    verifyValue("ws", (await cookies()).get(WORKSPACE_COOKIE)?.value) ?? "";
  return isWorkspaceId(value) ? value : null;
};

export const clearWorkspaceCookie = async () => {
  (await cookies()).delete(WORKSPACE_COOKIE);
};

export const setWorkspaceCookie = async (workspaceId: string) => {
  (await cookies()).set(
    WORKSPACE_COOKIE,
    signValue("ws", workspaceId, WORKSPACE_TOKEN_MAX_AGE),
    cookieOptions,
  );
};

const sandboxExists = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("demo_workspaces")
    .select("id")
    .eq("id", workspaceId)
    .eq("kind", "sandbox")
    .maybeSingle();
  // Not the same as a copy that is gone: the guest would lose their edits.
  if (error) throw new Error(error.message);
  return Boolean(data?.id);
};

/** Copies the hero, promo and gallery files a fresh copy of `srcId` points at. */
export const copyClonedAssets = async (destId: string, srcId: string) => {
  const supabase = createAdminClient();
  const [
    { data: src, error: srcError },
    { data: dest, error: destError },
    { data: srcAbout, error: srcAboutError },
    { data: destAbout, error: destAboutError },
  ] = await Promise.all([
    supabase
      .from("site_settings")
      .select("hero_path, promo_path")
      .eq("workspace_id", srcId)
      .maybeSingle(),
    supabase
      .from("site_settings")
      .select("hero_path, promo_path")
      .eq("workspace_id", destId)
      .maybeSingle(),
    supabase
      .from("site_about_images")
      .select("path, sort_order")
      .eq("workspace_id", srcId)
      .order("sort_order"),
    supabase
      .from("site_about_images")
      .select("path, sort_order")
      .eq("workspace_id", destId)
      .order("sort_order"),
  ]);

  const readError = srcError ?? destError ?? srcAboutError ?? destAboutError;
  if (readError) throw new Error(readError.message);

  const copy = async (fromPath: string | null, toPath: string | null) => {
    if (!fromPath || !toPath || fromPath === toPath) return;
    const { error } = await supabase.storage
      .from(SITE_ASSETS_BUCKET)
      .copy(fromPath, toPath);
    if (error) reportError("[workspace] copy image", error);
  };

  await copy(src?.hero_path ?? null, dest?.hero_path ?? null);
  await copy(src?.promo_path ?? null, dest?.promo_path ?? null);

  const sourceAbout = [...(srcAbout ?? [])].sort(
    (a, b) => (a.sort_order as number) - (b.sort_order as number),
  );
  const targetAbout = [...(destAbout ?? [])].sort(
    (a, b) => (a.sort_order as number) - (b.sort_order as number),
  );
  const aboutCount = Math.min(sourceAbout.length, targetAbout.length);
  for (let index = 0; index < aboutCount; index += 1) {
    await copy(
      (sourceAbout[index]?.path as string | null) ?? null,
      (targetAbout[index]?.path as string | null) ?? null,
    );
  }
};

/**
 * Gives a guest's copy its team's photos. The clone leaves them out, because
 * a file belongs to one salon: a guest who swaps a photo deletes the old
 * file, and that must never be the demo's own. Each employee gets a copy of
 * the photo, matched by name (a name that repeats is skipped).
 */
const copyStaffPhotos = async (destId: string, srcId: string) => {
  const supabase = createAdminClient();
  const [
    { data: srcStaff, error: srcError },
    { data: destStaff, error: destError },
  ] = await Promise.all([
    supabase
      .from("employees")
      .select("name, photo_path")
      .eq("workspace_id", srcId),
    supabase
      .from("employees")
      .select("id, name, photo_path")
      .eq("workspace_id", destId),
  ]);
  const readError = srcError ?? destError;
  if (readError) throw new Error(readError.message);
  const photoByName = new Map<string, string | null>();
  for (const row of srcStaff ?? []) {
    const name = String(row.name ?? "");
    photoByName.set(
      name,
      photoByName.has(name) ? null : ((row.photo_path as string | null) ?? null),
    );
  }
  await Promise.all(
    (destStaff ?? []).map(async (row) => {
      const from = photoByName.get(String(row.name ?? ""));
      if (!from || row.photo_path) return;
      const extension = /\.([a-z0-9]+)$/i.exec(from)?.[1] ?? "jpg";
      const to = workspaceAssetPath(destId, `employee-${row.id}.${extension}`);
      const { error } = await supabase.storage
        .from(SITE_ASSETS_BUCKET)
        .copy(from, to);
      if (error) {
        reportError("[workspace] copy photo", error);
        return;
      }
      await supabase
        .from("employees")
        .update({ photo_path: to })
        .eq("id", row.id)
        .eq("workspace_id", destId);
    }),
  );
};

const deleteSandboxAssets = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data: files, error } = await supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .list(workspaceId);
  if (error) throw new Error(error.message);
  if (files && files.length > 0) {
    const { error: removeError } = await supabase.storage
      .from(SITE_ASSETS_BUCKET)
      .remove(files.map((file) => `${workspaceId}/${file.name}`));
    if (removeError) throw new Error(removeError.message);
  }
};

const deleteSandbox = async (workspaceId: string | null) => {
  if (!workspaceId || !isWorkspaceId(workspaceId)) return;
  try {
    await deleteSandboxAssets(workspaceId);
  } catch (error) {
    reportError("[workspace] delete images", error);
    // The rows are deleted all the same.
  }
  const { error } = await createAdminClient().rpc("delete_sandbox_workspace", {
    p_id: workspaceId,
  });
  if (error) throw new Error(error.message);
};

const pruneStaleSandboxes = async () => {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("list_stale_sandbox_ids");
  if (error) throw new Error(error.message);
  for (const row of data ?? []) {
    await deleteSandbox(row.id as string);
  }
};

const enforceSandboxCap = async (max: number) => {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("list_sandbox_ids_over_cap", {
    p_max: max,
  });
  if (error) throw new Error(error.message);
  for (const row of data ?? []) {
    await deleteSandbox(row.id as string);
  }
};

export type GuestIdMaps = {
  services: Record<string, string>;
  employees: Record<string, string>;
  categories: Record<string, string>;
  appointments: Record<string, string>;
};

export const emptyGuestIdMaps = (): GuestIdMaps => ({
  services: {},
  employees: {},
  categories: {},
  appointments: {},
});

export const remapGuestId = (map: Record<string, string>, id: string) =>
  map[id] ?? id;

const mapByKey = <T extends { id: string }>(
  source: T[],
  dest: T[],
  keyOf: (row: T) => string,
) => {
  const destByKey = new Map(dest.map((row) => [keyOf(row), row.id]));
  const mapped: Record<string, string> = {};
  for (const row of source) {
    const next = destByKey.get(keyOf(row));
    if (next) mapped[row.id] = next;
  }
  return mapped;
};

export const buildGuestIdMaps = async (
  destId: string,
  srcId: string,
): Promise<GuestIdMaps> => {
  if (destId === srcId) return emptyGuestIdMaps();
  const supabase = createAdminClient();
  const results = await Promise.all([
    supabase
      .from("services")
      .select("id, name, sort_order")
      .eq("workspace_id", srcId),
    supabase
      .from("services")
      .select("id, name, sort_order")
      .eq("workspace_id", destId)
      // Archived first: where a name repeats, the one still offered wins.
      .order("archived_at", { nullsFirst: false }),
    supabase.from("employees").select("id, name").eq("workspace_id", srcId),
    supabase
      .from("employees")
      .select("id, name")
      .eq("workspace_id", destId)
      .order("archived_at", { nullsFirst: false }),
    supabase
      .from("service_categories")
      .select("id, name")
      .eq("workspace_id", srcId),
    supabase
      .from("service_categories")
      .select("id, name")
      .eq("workspace_id", destId),
  ]);
  // A failed read must not look like "nothing to map": the result is cached.
  const failed = results.find((result) => result.error);
  if (failed?.error) throw new Error(failed.error.message);
  const [
    { data: srcServices },
    { data: destServices },
    { data: srcEmployees },
    { data: destEmployees },
    { data: srcCategories },
    { data: destCategories },
  ] = results;

  return {
    services: mapByKey(
      (srcServices ?? []) as Array<{ id: string; name: string; sort_order: number }>,
      (destServices ?? []) as Array<{ id: string; name: string; sort_order: number }>,
      (row) => `${row.name}\0${row.sort_order}`,
    ),
    employees: mapByKey(
      (srcEmployees ?? []) as Array<{ id: string; name: string }>,
      (destEmployees ?? []) as Array<{ id: string; name: string }>,
      (row) => row.name,
    ),
    categories: mapByKey(
      (srcCategories ?? []) as Array<{ id: string; name: string }>,
      (destCategories ?? []) as Array<{ id: string; name: string }>,
      (row) => row.name,
    ),
    appointments: {},
  };
};

/**
 * buildGuestIdMaps, kept between requests. A guest's every admin request
 * needs the maps, and they only change when the guest edits services,
 * employees or service types; those writes expire the sandbox's cache tag
 * (adminWriteScope), so the six reads run once per change, not per request.
 */
export const guestIdMaps = (destId: string, srcId: string) =>
  destId === srcId
    ? Promise.resolve(emptyGuestIdMaps())
    : cachedForWorkspace(`guest-id-maps:${srcId}`, destId, () =>
        buildGuestIdMaps(destId, srcId),
      );

export const remapGuestAppointmentId = async (
  destId: string,
  id: string,
  srcId: string,
  supabase = createAdminClient(),
) => {
  if (!id || destId === srcId) return id;
  const { data: owned, error: ownedError } = await supabase
    .from("appointments")
    .select("id")
    .eq("id", id)
    .eq("workspace_id", destId)
    .maybeSingle();
  if (ownedError) throw new Error(ownedError.message);
  if (owned?.id) return id;

  const { data: source, error: sourceError } = await supabase
    .from("appointments")
    .select("start_time, phone, client_name")
    .eq("id", id)
    .eq("workspace_id", srcId)
    .maybeSingle();
  if (sourceError) throw new Error(sourceError.message);
  if (!source) return id;

  const { data: dest, error: destError } = await supabase
    .from("appointments")
    .select("id")
    .eq("workspace_id", destId)
    .eq("start_time", source.start_time)
    .eq("phone", source.phone)
    .eq("client_name", source.client_name)
    .limit(1)
    .maybeSingle();
  if (destError) throw new Error(destError.message);
  return (dest?.id as string | undefined) ?? id;
};

const cloneDemoWorkspace = async (srcId: string) => {
  await enforceSandboxCap(MAX_SANDBOXES - 1);
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("clone_canonical_workspace", {
    p_src: srcId,
  });
  if (error || typeof data !== "string" || !isWorkspaceId(data)) {
    throw new Error(error?.message ?? "Neuspelo kloniranje demo sajta.");
  }
  try {
    await Promise.all([
      copyClonedAssets(data, srcId),
      copyStaffPhotos(data, srcId),
    ]);
  } catch {
    // Missing source images must not block a sandbox.
  }
  return data;
};

/**
 * Where a demo guest's edits go: their own sandbox copy of the demo salon.
 * Only demo hosts have guests; a client salon has no sandbox.
 */
export const ensureGuestWriteWorkspace = async () => {
  const site = await getSiteWorkspace();
  if (site.kind !== "canonical") throw new Error("Unauthorized");
  const existing = await readWorkspaceCookie();
  if (existing && (await sandboxExists(existing))) {
    return {
      workspaceId: existing,
      maps: await guestIdMaps(existing, site.id),
    };
  }
  const workspaceId = await cloneDemoWorkspace(site.id);
  const maps = await guestIdMaps(workspaceId, site.id);
  await setWorkspaceCookie(workspaceId);
  return { workspaceId, maps };
};

/**
 * The salon whose data this request reads. A client host is always its own
 * salon. On a demo host a guest who has made edits sees their sandbox.
 */
export const getPublicWorkspaceId = cache(async () => {
  const site = await getSiteWorkspace();
  if (site.kind === "client") return site.id;
  if ((await getAdminRole()) === "owner") return site.id;
  const existing = await readWorkspaceCookie();
  if (existing && (await sandboxExists(existing))) return existing;
  return site.id;
});

/** Same resolution as the public site, so both share one memoized lookup. */
export const getAdminWorkspaceId = getPublicWorkspaceId;

export const discardCurrentSandbox = async () => {
  const current = await readWorkspaceCookie();
  await deleteSandbox(current);
  await clearWorkspaceCookie();
};

export const resetGuestWorkspace = async () => {
  await discardCurrentSandbox();
  return (await getSiteWorkspace()).id;
};

export const pruneGuestSandboxes = async () => {
  await pruneStaleSandboxes();
  await enforceSandboxCap(MAX_SANDBOXES);
};
