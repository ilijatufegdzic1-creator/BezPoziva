import "server-only";

import {
  isOwnerSession,
  requireAdmin,
} from "@/lib/admin-session";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAdminWorkspaceId,
  ensureGuestWriteWorkspace,
  emptyGuestIdMaps,
  buildGuestIdMaps,
  remapGuestId,
  remapGuestAppointmentId,
  isCanonicalWorkspace,
  CANONICAL_WORKSPACE_ID,
  type GuestIdMaps,
} from "@/lib/workspace";
import { revalidatePath } from "next/cache";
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
  const [workspaceId, isOwner] = await Promise.all([
    getAdminWorkspaceId(),
    isOwnerSession(),
  ]);
  const maps =
    isOwner || isCanonicalWorkspace(workspaceId)
      ? emptyGuestIdMaps()
      : await buildGuestIdMaps(workspaceId);
  return {
    supabase: createAdminClient(),
    workspaceId,
    isOwner,
    ...withGuestRemap(maps),
  };
});

export const adminWriteScope = async () => {
  await requireAdmin();
  const isOwner = await isOwnerSession();
  if (isOwner) {
    return {
      supabase: createAdminClient(),
      workspaceId: CANONICAL_WORKSPACE_ID,
      isOwner: true,
      ...withGuestRemap(emptyGuestIdMaps()),
    };
  }
  const { workspaceId, maps } = await ensureGuestWriteWorkspace();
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
  if (scope.isOwner || isCanonicalWorkspace(scope.workspaceId)) return id;
  return remapGuestAppointmentId(scope.workspaceId, id, scope.supabase);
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
