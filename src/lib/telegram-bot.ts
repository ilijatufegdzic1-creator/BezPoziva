import "server-only";

import { unstable_cache } from "next/cache";
import { MARKETING_SITE_URL } from "@/lib/marketing";
import { TELEGRAM_TIMEOUT_MS } from "@/lib/notify";
import {
  type TelegramWebhookInfo,
  TELEGRAM_ALLOWED_UPDATES,
  telegramWebhookFix,
} from "@/lib/telegram-actions";

const loadBotUsername = async () => {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) throw new Error("Missing TELEGRAM_BOT_TOKEN");
  const response = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
    cache: "no-store",
    signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
  });
  const payload = (await response.json()) as {
    ok?: boolean;
    result?: { username?: string };
  };
  const username = payload.result?.username?.trim();
  if (!response.ok || !payload.ok || !username) {
    throw new Error("Telegram getMe failed");
  }
  return username;
};

// Throws on failure, so a missing token or an outage is never cached.
const cachedBotUsername = unstable_cache(
  loadBotUsername,
  ["telegram-bot-username"],
  { revalidate: 60 * 60 * 24 },
);

/**
 * Link a salon owner opens to connect their Telegram; "" where the bot is not
 * configured (previews, or a machine without the token).
 */
export const telegramConnectUrl = async (linkCode: string) => {
  if (!linkCode) return "";
  try {
    return `https://t.me/${await cachedBotUsername()}?start=${linkCode}`;
  } catch {
    return "";
  }
};

const botCall = async (method: string, body?: Record<string, unknown>) => {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
    cache: "no-store",
    signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
  });
  const payload = (await response.json()) as {
    ok?: boolean;
    result?: unknown;
    description?: string;
  };
  if (!response.ok || !payload.ok) {
    throw new Error(`Telegram ${method} failed: ${payload.description ?? response.status}`);
  }
  return payload.result;
};

/**
 * Keeps the bot's webhook registered: pointed at us, signed with
 * TELEGRAM_WEBHOOK_SECRET and delivering TELEGRAM_ALLOWED_UPDATES. An address
 * that is already set is kept. Production only, so a preview or a development
 * machine can never take the bot over. Throws when Telegram refuses.
 */
export const ensureTelegramWebhook = async (): Promise<
  "ok" | "updated" | "skipped"
> => {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (
    process.env.VERCEL_ENV !== "production" ||
    !process.env.TELEGRAM_BOT_TOKEN?.trim() ||
    !secret
  ) {
    return "skipped";
  }
  const info = ((await botCall("getWebhookInfo")) ?? {}) as TelegramWebhookInfo;
  const fix = telegramWebhookFix(info, MARKETING_SITE_URL);
  if (!fix) return "ok";
  await botCall("setWebhook", {
    url: fix.url,
    secret_token: secret,
    allowed_updates: TELEGRAM_ALLOWED_UPDATES,
  });
  return "updated";
};
