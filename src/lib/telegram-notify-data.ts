import { reportError } from "@/lib/report-error";
import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";
import {
  type TelegramChoices,
  type TelegramKind,
  telegramChoices,
} from "@/lib/telegram-notify";

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * What the salon wants on Telegram, read fresh. A failed read counts as the
 * defaults, so a salon keeps getting what every salon got before the choice
 * existed.
 */
export const readTelegramChoices = async (
  supabase: AdminClient,
  workspaceId: string,
): Promise<TelegramChoices> => {
  const { data, error } = await supabase
    .from("site_settings")
    .select("telegram_notify")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) {
    reportError("[telegram notify] read", error.message);
    return telegramChoices(null);
  }
  return telegramChoices(data?.telegram_notify);
};

/** Turns one kind on or off and returns the choice as it then stands. */
export const saveTelegramChoice = async (
  supabase: AdminClient,
  workspaceId: string,
  kind: TelegramKind,
  on: boolean,
): Promise<TelegramChoices> => {
  const { data: current, error: readError } = await supabase
    .from("site_settings")
    .select("telegram_notify")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (readError) throw new Error(readError.message);
  if (!current) throw new Error("Podešavanja salona nisu pronađena.");
  const next = { ...telegramChoices(current.telegram_notify), [kind]: on };
  const { error } = await supabase
    .from("site_settings")
    .update({ telegram_notify: next, updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  if (error) throw new Error(error.message);
  return next;
};
