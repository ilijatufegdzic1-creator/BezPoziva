import "server-only";

import { notifyOperatorTelegram, sendTelegramMessage } from "@/lib/notify";
import { createAdminClient } from "@/lib/supabase/admin";

export type SalonNotifyResult = "sent" | "failed" | "no_target";

/**
 * Telegram message to whoever runs the salon:
 * - a client salon: every chat its owner has connected;
 * - one of our demos: our own chat;
 * - a guest's sandbox: nobody.
 * Never throws; a booking must not fail because Telegram is down.
 */
export const notifySalonTelegram = async (
  workspaceId: string,
  text: string,
): Promise<SalonNotifyResult> => {
  try {
    const supabase = createAdminClient();
    const { data: workspace } = await supabase
      .from("demo_workspaces")
      .select("kind")
      .eq("id", workspaceId)
      .maybeSingle();
    if (workspace?.kind === "canonical") {
      return (await notifyOperatorTelegram(text)) ? "sent" : "failed";
    }
    if (workspace?.kind !== "client") return "no_target";

    const { data: account } = await supabase
      .from("salon_accounts")
      .select("telegram_chat_ids")
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    const chats = ((account?.telegram_chat_ids as string[] | null) ?? []).filter(
      (chat) => chat.trim(),
    );
    if (chats.length === 0) return "no_target";

    const results = await Promise.all(
      chats.map((chat) => sendTelegramMessage(chat, text)),
    );
    return results.some(Boolean) ? "sent" : "failed";
  } catch {
    return "failed";
  }
};
