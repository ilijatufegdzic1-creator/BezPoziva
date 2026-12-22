"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isOwnerDemo, signOwnerLink } from "@/lib/demo-entry";
import { requireOwnerPage } from "@/lib/field-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { salonOriginFrom } from "@/lib/tenant-host";

/**
 * „Uđi kao šef“: sends the owner, signed in to /teren with the owner's
 * password, into a demo's admin as its owner, with no password typed on the
 * demo. An agent's field code does not open it. Only the two demos: a
 * client's salon is never opened this way. Anyone else lands on the field
 * login.
 */
export const openDemoAsOwner = async (workspaceId: string) => {
  await requireOwnerPage();
  if (!isOwnerDemo(workspaceId)) redirect("/teren");

  const { data, error } = await createAdminClient()
    .from("workspace_hosts")
    .select("host")
    .eq("workspace_id", workspaceId)
    .order("is_primary", { ascending: false })
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const host = (data?.host as string | undefined)?.trim();
  if (!host) throw new Error("Demo nema adresu.");

  const h = await headers();
  const origin = salonOriginFrom(
    host,
    h.get("x-forwarded-host") ?? h.get("host") ?? "",
  );
  redirect(`${origin}/ulaz/vlasnik/${signOwnerLink(workspaceId)}`);
};
