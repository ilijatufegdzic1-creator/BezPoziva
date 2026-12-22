import "server-only";

import { sendTelegramMessage } from "@/lib/notify";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TelegramKeyboard } from "@/lib/telegram-actions";
import type { TelegramKind } from "@/lib/telegram-notify";
import { readTelegramChoices } from "@/lib/telegram-notify-data";

export type SalonNotifyResult = "sent" | "failed" | "no_target";

/**
 * The Telegram chats of whoever runs the salon:
 * - a client salon: every chat its owner has connected;
 * - one of our demos: our own chat;
 * - a guest's sandbox: none.
 */
const salonTelegramChats = async (workspaceId: string) => {
  const supabase = createAdminClient();
  const { data: workspace, error: workspaceError } = await supabase
    .from("demo_workspaces")
    .select("kind")
    .eq("id", workspaceId)
    .maybeSingle();
  // A failed read must not pass for a salon without Telegram.
  if (workspaceError) throw new Error(workspaceError.message);
  if (workspace?.kind === "canonical") {
    const chat = process.env.TELEGRAM_CHAT_ID?.trim() ?? "";
    return { kind: "canonical" as const, chats: chat ? [chat] : [] };
  }
  if (workspace?.kind !== "client") {
    return { kind: "other" as const, chats: [] as string[] };
  }

  const { data: account, error: accountError } = await supabase
    .from("salon_accounts")
    .select("telegram_chat_ids")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (accountError) throw new Error(accountError.message);
  const chats = ((account?.telegram_chat_ids as string[] | null) ?? [])
    .map((chat) => String(chat).trim())
    .filter(Boolean);
  return { kind: "client" as const, chats };
};

/**
 * Telegram message to whoever runs the salon, with buttons under it when a
 * keyboard is given. `kind` says what the message is about: one the owner
 * has turned off on "Obaveštenja" is not sent, and counts as having nobody
 * to tell. Never throws; a booking must not fail because Telegram is down.
 */
export const notifySalonTelegram = async (
  workspaceId: string,
  kind: TelegramKind,
  text: string,
  keyboard?: TelegramKeyboard,
): Promise<SalonNotifyResult> => {
  try {
    const [{ kind: salon, chats }, choices] = await Promise.all([
      salonTelegramChats(workspaceId),
      readTelegramChoices(createAdminClient(), workspaceId),
    ]);
    if (!choices[kind]) return "no_target";
    if (chats.length === 0) return salon === "canonical" ? "failed" : "no_target";

    const results = await Promise.all(
      chats.map((chat) => sendTelegramMessage(chat, text, keyboard)),
    );
    if (results.some(Boolean)) return "sent";
    reportError("[salon telegram]", "Nijedan telefon salona nije primio poruku");
    return "failed";
  } catch (error) {
    reportError("[salon telegram]", error);
    return "failed";
  }
};

/**
 * Whether this chat gets the salon's notifications. A tap on a button is
 * obeyed only then: an appointment's id alone must not be enough.
 */
export const salonHasTelegramChat = async (
  workspaceId: string,
  chatId: string,
) => {
  const chat = chatId.trim();
  if (!chat) return false;
  const { chats } = await salonTelegramChats(workspaceId);
  return chats.includes(chat);
};
