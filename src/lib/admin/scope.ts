import "server-only";

import {
  isOwnerSession,
  requireAdmin,
} from "@/lib/admin-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteWorkspace } from "@/lib/tenant";
import {
  getAdminWorkspaceId,
  ensureGuestWriteWorkspace,
  emptyGuestIdMaps,
  buildGuestIdMaps,
  remapGuestId,
  remapGuestAppointmentId,
  type GuestIdMaps,
} from "@/lib/workspace";
import { revalidatePath, updateTag } from "next/cache";
import { workspaceCacheTag } from "@/lib/public-cache";
import { cache } from "react";

export const withGuestRemap = (maps: GuestIdMaps) => ({
  remapService: (id: string) => remapGuestId(maps.services, id),
  remapEmployee: (id: string) => remapGuestId(maps.employees, id),
  remapCategory: (id: string) => remapGuestId(maps.categories, id),
  remapAppointment: (id: string) => remapGuestId(maps.appointments, id),
});

/** Read-only scope, memoized per request: layout and page share one lookup. */
export const adminScope = cache(async () => {
  await requireAdmin();
  const [workspaceId, isOwner, site] = await Promise.all([
    getAdminWorkspaceId(),
    isOwnerSession(),
    getSiteWorkspace(),
  ]);
  const maps =
    isOwner || workspaceId === site.id
      ? emptyGuestIdMaps()
      : await buildGuestIdMaps(workspaceId, site.id);
  return {
    supabase: createAdminClient(),
    workspaceId,
    isOwner,
    /** One of our demos, as opposed to a client's salon. */
    isDemo: site.kind === "canonical",
    ...withGuestRemap(maps),
  };
});

/**
 * Scope for admin actions that write. By default it expires the workspace's
 * public data cache; Next applies the expiry when the action finishes, i.e.
 * after the write, so the next public request reads fresh data. Only call
 * this from Server Actions: updateTag throws anywhere else.
 *
 * Pass `publicData: false` only for writes that touch nothing the public
 * cache holds (appointments, loyalty redemptions). Expiring a tag also makes
 * Next re-render the current page in the action response, which those
 * actions do not need.
 */
export const adminWriteScope = async ({
  publicData = true,
}: { publicData?: boolean } = {}) => {
  await requireAdmin();
  const [isOwner, site] = await Promise.all([
    isOwnerSession(),
    getSiteWorkspace(),
  ]);
  if (isOwner) {
    if (publicData) updateTag(workspaceCacheTag(site.id));
    return {
      supabase: createAdminClient(),
      workspaceId: site.id,
      isOwner: true,
      ...withGuestRemap(emptyGuestIdMaps()),
    };
  }
  const { workspaceId, maps } = await ensureGuestWriteWorkspace();
  if (publicData) updateTag(workspaceCacheTag(workspaceId));
  return {
    supabase: createAdminClient(),
    workspaceId,
    isOwner: false,
    ...withGuestRemap(maps),
  };
};

export const resolveAppointmentId = async (
  scope: {
    supabase: ReturnType<typeof createAdminClient>;
    workspaceId: string;
    isOwner: boolean;
  },
  id: string,
) => {
  if (scope.isOwner) return id;
  const site = await getSiteWorkspace();
  if (scope.workspaceId === site.id) return id;
  return remapGuestAppointmentId(
    scope.workspaceId,
    id,
    site.id,
    scope.supabase,
  );
};

export const revalidateIfCanonical = (isOwner: boolean) => {
  if (!isOwner) return;
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/o-nama");
  revalidatePath("/admin");
};

export type AdminScope = Awaited<ReturnType<typeof adminScope>>;
export type AdminWriteScope = Awaited<ReturnType<typeof adminWriteScope>>;
