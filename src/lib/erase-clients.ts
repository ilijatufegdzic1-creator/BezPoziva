import "server-only";

import { KEEP_CLIENT_MONTHS } from "@/lib/privacy-policy";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Erases clients of client salons whose last appointment is older than the
 * privacy policy says they are kept. The appointments stay, nameless.
 */
export const eraseInactiveClients = async () => {
  const { error } = await createAdminClient().rpc("erase_inactive_clients", {
    p_months: KEEP_CLIENT_MONTHS,
  });
  if (error) throw new Error(error.message);
};
