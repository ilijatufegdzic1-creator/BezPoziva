import {
  answerTelegramCallback,
  editTelegramKeyboard,
  editTelegramMessage,
  sendTelegramMessage,
} from "@/lib/notify";
import { reportError } from "@/lib/report-error";
import { safeEqual } from "@/lib/signed-cookie";
import { createAdminClient } from "@/lib/supabase/admin";
import { callbackToast, parseAppointmentCallback } from "@/lib/telegram-actions";
import { handleAppointmentTap } from "@/lib/telegram-appointment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A salon can send its notifications to a few phones, not to a crowd. */
const MAX_CHATS_PER_SALON = 5;

type TelegramCallback = {
  id?: string;
  data?: string;
  message?: {
    message_id?: number;
    chat?: { id?: number | string };
  };
};

type TelegramUpdate = {
  message?: {
    text?: string;
    chat?: { id?: number | string };
  };
  /** A tap on a button under one of our messages. */
  callback_query?: TelegramCallback;
};

const HELP =
  "Ovaj bot šalje obaveštenja o rezervacijama. Da ga povežeš sa svojim salonom, otvori link koji ti je poslao BezPoziva.";

const connectChat = async (code: string, chatId: string) => {
  const supabase = createAdminClient();
  const { data: account, error } = await supabase
    .from("salon_accounts")
    .select("workspace_id, telegram_chat_ids")
    .eq("telegram_link_code", code)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!account) return "Link nije važeći. Zatraži novi od BezPoziva.";

  const workspaceId = account.workspace_id as string;
  const { data: settings, error: settingsError } = await supabase
    .from("site_settings")
    .select("salon_name")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (settingsError) throw new Error(settingsError.message);
  const salon = (settings?.salon_name as string | undefined)?.trim() || "salon";

  const chats = (account.telegram_chat_ids as string[] | null) ?? [];
  if (chats.includes(chatId)) {
    return `Ovaj Telegram je već povezan: ${salon}. Obaveštenja stižu ovde.`;
  }
  if (chats.length >= MAX_CHATS_PER_SALON) {
    return "Ovaj salon je već povezan sa najvećim brojem telefona. Javi se BezPoziva.";
  }
  const { error: updateError } = await supabase
    .from("salon_accounts")
    .update({ telegram_chat_ids: [...chats, chatId] })
    .eq("workspace_id", workspaceId);
  if (updateError) throw new Error(updateError.message);
  return `Povezano: ${salon}. Ovde će stizati nove rezervacije, otkazivanja i večernji pregled dana.`;
};

/**
 * A tap on a button under a reservation message: Potvrdi, Otkaži, or an
 * employee's name. The tap is always answered, or the button keeps spinning
 * on the owner's phone.
 */
const answerTap = async (callback: TelegramCallback) => {
  const callbackId = callback.id?.trim() ?? "";
  if (!callbackId) return;
  const chatId = String(callback.message?.chat?.id ?? "").trim();
  const messageId = callback.message?.message_id;
  const parsed = parseAppointmentCallback(callback.data ?? "");
  if (!parsed || !chatId || typeof messageId !== "number") {
    await answerTelegramCallback(callbackId);
    return;
  }

  try {
    const result = await handleAppointmentTap(chatId, parsed);
    if (result.message) {
      await editTelegramMessage(
        chatId,
        messageId,
        result.message.text,
        result.message.keyboard,
      );
    } else if (result.keyboard) {
      await editTelegramKeyboard(chatId, messageId, result.keyboard);
    }
    await answerTelegramCallback(
      callbackId,
      callbackToast(result.toast),
      result.alert === true,
    );
  } catch (error) {
    reportError("[telegram webhook] tap", error);
    await answerTelegramCallback(
      callbackId,
      "Nije uspelo. Pokušaj ponovo ili otvori admin.",
      true,
    );
  }
};

/**
 * Telegram calls this for every message sent to the bot and every tap on a
 * button under our messages. The only message it understands is
 * `/start <code>`, which a salon owner sends by opening their connect link;
 * the chat is then added to that salon.
 */
export async function POST(request: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const given =
    request.headers.get("x-telegram-bot-api-secret-token")?.trim() ?? "";
  if (!secret || !given || !safeEqual(given, secret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const update = (await request.json()) as TelegramUpdate;
    if (update.callback_query) {
      await answerTap(update.callback_query);
      return Response.json({ ok: true });
    }
    const chatId = String(update.message?.chat?.id ?? "").trim();
    const text = update.message?.text?.trim() ?? "";
    if (chatId) {
      const code = text.match(/^\/start(?:@\w+)?\s+([\w-]{8,64})$/)?.[1];
      const reply = code ? await connectChat(code, chatId) : HELP;
      await sendTelegramMessage(chatId, reply);
    }
  } catch (error) {
    reportError("[telegram webhook]", error);
  }
  // Always 200: Telegram retries anything else, and a retry cannot fix it.
  return Response.json({ ok: true });
}
