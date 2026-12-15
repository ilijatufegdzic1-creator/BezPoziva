import { sendTelegramMessage } from "@/lib/notify";
import { safeEqual } from "@/lib/signed-cookie";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A salon can send its notifications to a few phones, not to a crowd. */
const MAX_CHATS_PER_SALON = 5;

type TelegramUpdate = {
  message?: {
    text?: string;
    chat?: { id?: number | string };
  };
};

const HELP =
  "Ovaj bot šalje obaveštenja o rezervacijama. Da ga povežete sa svojim salonom, otvorite link koji ste dobili od BezPoziva.";

const connectChat = async (code: string, chatId: string) => {
  const supabase = createAdminClient();
  const { data: account, error } = await supabase
    .from("salon_accounts")
    .select("workspace_id, telegram_chat_ids")
    .eq("telegram_link_code", code)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!account) return "Link nije važeći. Zatražite novi od BezPoziva.";

  const workspaceId = account.workspace_id as string;
  const { data: settings } = await supabase
    .from("site_settings")
    .select("salon_name")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  const salon = (settings?.salon_name as string | undefined)?.trim() || "salon";

  const chats = (account.telegram_chat_ids as string[] | null) ?? [];
  if (chats.includes(chatId)) {
    return `Već ste povezani: ${salon}. Obaveštenja stižu ovde.`;
  }
  if (chats.length >= MAX_CHATS_PER_SALON) {
    return "Ovaj salon je već povezan sa najvećim brojem telefona. Javite se BezPoziva.";
  }
  const { error: updateError } = await supabase
    .from("salon_accounts")
    .update({ telegram_chat_ids: [...chats, chatId] })
    .eq("workspace_id", workspaceId);
  if (updateError) throw new Error(updateError.message);
  return `Povezano: ${salon}. Ovde će stizati nove rezervacije, otkazivanja i večernji pregled dana.`;
};

/**
 * Telegram calls this for every message sent to the bot. The only thing it
 * understands is `/start <code>`, which a salon owner sends by opening their
 * connect link; the chat is then added to that salon.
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
    const chatId = String(update.message?.chat?.id ?? "").trim();
    const text = update.message?.text?.trim() ?? "";
    if (chatId) {
      const code = text.match(/^\/start(?:@\w+)?\s+([\w-]{8,64})$/)?.[1];
      const reply = code ? await connectChat(code, chatId) : HELP;
      await sendTelegramMessage(chatId, reply);
    }
  } catch (error) {
    console.error("[telegram webhook]", error);
  }
  // Always 200: Telegram retries anything else, and a retry cannot fix it.
  return Response.json({ ok: true });
}
