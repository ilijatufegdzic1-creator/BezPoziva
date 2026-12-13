import "server-only";

import { unstable_cache } from "next/cache";

/**
 * Cross-request cache for public salon data (appearance, services, staff,
 * hours, about page). Busy slots are never cached here.
 *
 * Every entry is tagged with its workspace, and adminWriteScope expires that
 * tag whenever an admin action may have changed the workspace, so edits show
 * on the next request. The TTL only covers changes made outside the app, such
 * as edits in the Supabase dashboard or seed scripts.
 */
const PUBLIC_DATA_TTL_SECONDS = 300;

export const workspaceCacheTag = (workspaceId: string) => `ws:${workspaceId}`;

/**
 * Caches `load` per workspace. `load` must throw on failure so errors are not
 * cached, and must not read cookies or headers.
 */
export const cachedForWorkspace = <T>(
  name: string,
  workspaceId: string,
  load: () => Promise<T>,
) =>
  unstable_cache(load, ["public", name, workspaceId], {
    tags: [workspaceCacheTag(workspaceId)],
    revalidate: PUBLIC_DATA_TTL_SECONDS,
  })();
