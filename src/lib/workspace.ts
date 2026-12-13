import { cookies } from "next/headers";
import { cache } from "react";
import { getAdminRole } from "@/lib/admin-session";
import { signValue, verifyValue } from "@/lib/signed-cookie";
import { createAdminClient } from "@/lib/supabase/admin";
import { SITE_ASSETS_BUCKET } from "@/lib/theme";

export const HAIR_CANONICAL_WORKSPACE_ID =
  "00000000-0000-4000-8000-000000000001";
export const BEAUTY_CANONICAL_WORKSPACE_ID =
  "00000000-0000-4000-8000-000000000002";
export const WORKSPACE_COOKIE = "fsdemo_ws";
export const MAX_SANDBOXES = 20;
const WORKSPACE_TOKEN_MAX_AGE = 60 * 60 * 24 * 30;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const fromEnv = process.env.CANONICAL_WORKSPACE_ID?.trim() ?? "";
export const CANONICAL_WORKSPACE_ID = UUID_RE.test(fromEnv)
  ? fromEnv
  : HAIR_CANONICAL_WORKSPACE_ID;

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};

export const isCanonicalWorkspace = (workspaceId: string) =>
  workspaceId === CANONICAL_WORKSPACE_ID;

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

const isWorkspaceId = (value: string) => UUID_RE.test(value);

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
  const { data } = await supabase
    .from("demo_workspaces")
    .select("id")
    .eq("id", workspaceId)
    .eq("kind", "sandbox")
    .maybeSingle();
  return Boolean(data?.id);
};

const copyClonedAssets = async (destId: string) => {
  const supabase = createAdminClient();
  const [
    { data: src },
    { data: dest },
    { data: srcAbout },
    { data: destAbout },
  ] = await Promise.all([
    supabase
      .from("site_settings")
      .select("hero_path, promo_path")
      .eq("workspace_id", CANONICAL_WORKSPACE_ID)
      .maybeSingle(),
    supabase
      .from("site_settings")
      .select("hero_path, promo_path")
      .eq("workspace_id", destId)
      .maybeSingle(),
    supabase
      .from("site_about_images")
      .select("path, sort_order")
      .eq("workspace_id", CANONICAL_WORKSPACE_ID)
      .order("sort_order"),
    supabase
      .from("site_about_images")
      .select("path, sort_order")
      .eq("workspace_id", destId)
      .order("sort_order"),
  ]);

  const copy = async (fromPath: string | null, toPath: string | null) => {
    if (!fromPath || !toPath || fromPath === toPath) return;
    await supabase.storage.from(SITE_ASSETS_BUCKET).copy(fromPath, toPath);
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

const deleteSandboxAssets = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data: files } = await supabase.storage
    .from(SITE_ASSETS_BUCKET)
    .list(workspaceId);
  if (files && files.length > 0) {
    await supabase.storage
      .from(SITE_ASSETS_BUCKET)
      .remove(files.map((file) => `${workspaceId}/${file.name}`));
  }
};

const deleteSandbox = async (workspaceId: string | null) => {
  if (!workspaceId || !isWorkspaceId(workspaceId)) return;
  try {
    await deleteSandboxAssets(workspaceId);
  } catch {
    // Row delete still proceeds if storage is empty.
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
  srcId: string = CANONICAL_WORKSPACE_ID,
): Promise<GuestIdMaps> => {
  if (destId === srcId) return emptyGuestIdMaps();
  const supabase = createAdminClient();
  const [
    { data: srcServices },
    { data: destServices },
    { data: srcEmployees },
    { data: destEmployees },
    { data: srcCategories },
    { data: destCategories },
  ] = await Promise.all([
    supabase
      .from("services")
      .select("id, name, sort_order")
      .eq("workspace_id", srcId),
    supabase
      .from("services")
      .select("id, name, sort_order")
      .eq("workspace_id", destId),
    supabase.from("employees").select("id, name").eq("workspace_id", srcId),
    supabase.from("employees").select("id, name").eq("workspace_id", destId),
    supabase
      .from("service_categories")
      .select("id, name")
      .eq("workspace_id", srcId),
    supabase
      .from("service_categories")
      .select("id, name")
      .eq("workspace_id", destId),
  ]);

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

export const remapGuestAppointmentId = async (
  destId: string,
  id: string,
  supabase = createAdminClient(),
  srcId: string = CANONICAL_WORKSPACE_ID,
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

export const cloneCanonicalWorkspace = async () => {
  await enforceSandboxCap(MAX_SANDBOXES - 1);
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("clone_canonical_workspace", {
    p_src: CANONICAL_WORKSPACE_ID,
  });
  if (error || typeof data !== "string" || !isWorkspaceId(data)) {
    throw new Error(error?.message ?? "Neuspelo kloniranje demo sajta.");
  }
  try {
    await copyClonedAssets(data);
  } catch {
    // Missing source images must not block a sandbox.
  }
  return data;
};

export const ensureGuestWriteWorkspace = async () => {
  const existing = await readWorkspaceCookie();
  if (existing && (await sandboxExists(existing))) {
    return {
      workspaceId: existing,
      maps: await buildGuestIdMaps(existing),
    };
  }
  const workspaceId = await cloneCanonicalWorkspace();
  const maps = await buildGuestIdMaps(workspaceId);
  await setWorkspaceCookie(workspaceId);
  return { workspaceId, maps };
};

export const getPublicWorkspaceId = cache(async () => {
  if ((await getAdminRole()) === "owner") return CANONICAL_WORKSPACE_ID;
  const existing = await readWorkspaceCookie();
  if (existing && (await sandboxExists(existing))) return existing;
  return CANONICAL_WORKSPACE_ID;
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
  return CANONICAL_WORKSPACE_ID;
};

export const pruneGuestSandboxes = async () => {
  await pruneStaleSandboxes();
  await enforceSandboxCap(MAX_SANDBOXES);
};
