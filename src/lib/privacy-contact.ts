import "server-only";

import type { PolicyContact } from "@/lib/privacy-policy";
import { cachedForWorkspace } from "@/lib/public-cache";
import { createAdminClient } from "@/lib/supabase/admin";

/** What the salon wrote under „Opšte informacije“, for its privacy page. */
export const fetchPolicyContact = (workspaceId: string) =>
  cachedForWorkspace("privacy-contact", workspaceId, async () => {
    const { data, error } = await createAdminClient()
      .from("site_settings")
      .select("salon_name, address, contact_phone, contact_email")
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const contact: PolicyContact = {
      name: data?.salon_name?.trim() ?? "",
      address: data?.address?.trim() ?? "",
      phone: data?.contact_phone?.trim() ?? "",
      email: data?.contact_email?.trim() ?? "",
    };
    return contact;
  });
