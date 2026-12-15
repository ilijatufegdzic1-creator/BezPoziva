import "server-only";

import { unstable_cache } from "next/cache";
import { headers } from "next/headers";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isSalonSubdomain,
  isWorkspaceId,
  lookupHostFor,
  normalizeHost,
} from "@/lib/tenant-host";

export const HAIR_CANONICAL_WORKSPACE_ID =
  "00000000-0000-4000-8000-000000000001";
export const BEAUTY_CANONICAL_WORKSPACE_ID =
  "00000000-0000-4000-8000-000000000002";

export { isWorkspaceId };

const fromEnv = process.env.CANONICAL_WORKSPACE_ID?.trim() ?? "";

/**
 * Salon shown on hosts that belong to no salon: localhost, preview
 * deployments and the project's own vercel.app address.
 */
export const DEFAULT_WORKSPACE_ID = isWorkspaceId(fromEnv)
  ? fromEnv
  : HAIR_CANONICAL_WORKSPACE_ID;

export type SalonStatus = "active" | "paused" | "ended";

export type SiteWorkspace = {
  id: string;
  /** `canonical` is one of our demos, `client` is a paying salon. */
  kind: "canonical" | "client";
  status: SalonStatus;
  host: string;
  /** False when the host matched nothing and the default demo is shown. */
  known: boolean;
};

type HostMatch = Pick<SiteWorkspace, "id" | "kind" | "status">;

const HOSTS_TAG = "workspace-hosts";

export const hostCacheTag = (host: string) => `host:${host}`;
export const workspaceHostsTag = () => HOSTS_TAG;

const loadHost = async (host: string): Promise<HostMatch | null> => {
  const supabase = createAdminClient();
  const { data: row, error } = await supabase
    .from("workspace_hosts")
    .select("workspace_id")
    .eq("host", host)
    .maybeSingle();
  if (error) {
    // Until the hosts table exists there are no client salons, so every host
    // is the default demo. Any other failure must not show a wrong salon.
    if (error.code === "PGRST205" || error.code === "42P01") return null;
    throw new Error(error.message);
  }
  const id = row?.workspace_id as string | undefined;
  if (!id) return null;

  const [{ data: workspace, error: workspaceError }, { data: account, error: accountError }] =
    await Promise.all([
      supabase.from("demo_workspaces").select("kind").eq("id", id).maybeSingle(),
      supabase
        .from("salon_accounts")
        .select("status")
        .eq("workspace_id", id)
        .maybeSingle(),
    ]);
  if (workspaceError) throw new Error(workspaceError.message);
  if (accountError) throw new Error(accountError.message);

  if (workspace?.kind === "client") {
    const status = account?.status;
    return {
      id,
      kind: "client",
      status: status === "paused" || status === "ended" ? status : "active",
    };
  }
  if (workspace?.kind === "canonical") {
    return { id, kind: "canonical", status: "active" };
  }
  return null;
};

/**
 * Host -> salon, shared across requests. Owner actions that add a host or
 * change a salon's status expire the tags, so the short TTL only covers
 * changes made straight in the database.
 */
const lookupHost = (host: string) =>
  unstable_cache(() => loadHost(host), ["workspace-host", host], {
    tags: [HOSTS_TAG, hostCacheTag(host)],
    revalidate: 60,
  })();

const allowLocalAlias = process.env.VERCEL_ENV !== "production";

/** The salon this request's host belongs to. Memoized per request. */
export const getSiteWorkspace = cache(async (): Promise<SiteWorkspace> => {
  const h = await headers();
  const host = normalizeHost(h.get("x-forwarded-host") ?? h.get("host"));
  const fallback: SiteWorkspace = {
    id: DEFAULT_WORKSPACE_ID,
    kind: "canonical",
    status: "active",
    host,
    known: false,
  };
  if (!host) return fallback;

  const match = await lookupHost(lookupHostFor(host, allowLocalAlias));
  return match ? { ...match, host, known: true } : fallback;
});

export const getSiteWorkspaceId = async () => (await getSiteWorkspace()).id;

/**
 * True for an address under our own domain that belongs to no salon, such as
 * a mistyped link. Those visitors are sent to the marketing site.
 */
export const isStraySalonHost = (site: SiteWorkspace) =>
  !site.known &&
  process.env.VERCEL_ENV === "production" &&
  isSalonSubdomain(site.host);
