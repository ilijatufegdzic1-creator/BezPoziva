import "server-only";

import { unstable_cache } from "next/cache";

const loadBotUsername = async () => {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) throw new Error("Missing TELEGRAM_BOT_TOKEN");
  const response = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
    cache: "no-store",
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
