import "server-only";

import { MAX_CLIENT_NOTE } from "@/app/admin/klijenti/client-text";
import { clientPhoneKey } from "@/lib/booking-rules";
import { refused } from "@/lib/refused";
import type { createAdminClient } from "@/lib/supabase/admin";

const MAX_CLIENT_KEY_LENGTH = 60;

/**
 * Saves the salon's note on a client; an empty note removes it. The caller
 * has already settled who is asking and that they may write it.
 */
export const writeClientNote = async (
  supabase: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  phone: string,
  note: string,
) => {
  const phoneKey = clientPhoneKey(String(phone ?? ""));
  if (!phoneKey || phoneKey.length > MAX_CLIENT_KEY_LENGTH) {
    return { ok: false as const, error: "Nepoznat klijent." };
  }
  const text = String(note ?? "").trim();
  if (text.length > MAX_CLIENT_NOTE) {
    return {
      ok: false as const,
      error: `Beleška može imati najviše ${MAX_CLIENT_NOTE} znakova.`,
    };
  }
  const { error } = text
    ? await supabase.from("client_notes").upsert(
        {
          workspace_id: workspaceId,
          phone_key: phoneKey,
          note: text,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "workspace_id,phone_key" },
      )
    : // The row may also hold when the client was let to book again, so an
      // emptied note is cleared, not deleted.
      await supabase
        .from("client_notes")
        .update({ note: "", updated_at: new Date().toISOString() })
        .eq("workspace_id", workspaceId)
        .eq("phone_key", phoneKey);
  if (error) return refused("[client-notes] writeClientNote", error);
  return { ok: true as const, note: text };
};
