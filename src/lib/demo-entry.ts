import "server-only";

import { signValue, verifyValue } from "@/lib/signed-cookie";
import {
  BEAUTY_CANONICAL_WORKSPACE_ID,
  HAIR_CANONICAL_WORKSPACE_ID,
  type SiteWorkspace,
} from "@/lib/tenant";

/** The demos /teren can open straight as the owner. */
export const OWNER_DEMOS = [
  { id: HAIR_CANONICAL_WORKSPACE_ID, label: "Frizerski demo" },
  { id: BEAUTY_CANONICAL_WORKSPACE_ID, label: "Kozmetički demo" },
] as const;

export const isOwnerDemo = (workspaceId: string) =>
  OWNER_DEMOS.some((demo) => demo.id === workspaceId);

/**
 * Long enough for one redirect from the owner panel to the demo's host,
 * short enough that a link left in a log opens nothing.
 */
const OWNER_LINK_MAX_AGE = 60;

/** A pass that signs one browser in as the owner of one demo. */
export const signOwnerLink = (workspaceId: string) =>
  signValue("owner-link", workspaceId, OWNER_LINK_MAX_AGE);

/** The demo a pass is for; null when it is forged, expired or for no demo. */
export const readOwnerLink = (token: string) => {
  const workspaceId = verifyValue("owner-link", token);
  return workspaceId && isOwnerDemo(workspaceId) ? workspaceId : null;
};

/**
 * A demo whose admin anyone may walk into as a guest. In production only a
 * demo's own address counts, not a host that merely falls back to one.
 */
export const isOpenDemo = (site: SiteWorkspace) =>
  site.kind === "canonical" &&
  (site.known || process.env.VERCEL_ENV !== "production");

/** Where a guest lands after walking into a demo's admin. */
const GUEST_LANDINGS: Record<string, string> = {
  rezervacije: "/admin/rezervacije",
};

/** Only the pages named here: the address never decides where to send. */
export const guestLanding = (next: string | null) =>
  (next && GUEST_LANDINGS[next]) || "/admin/termini";
