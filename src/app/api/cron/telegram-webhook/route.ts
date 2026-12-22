import { isCronAuthorized } from "@/lib/cron-auth";
import { markJobDone } from "@/lib/job-runs";
import { reportError } from "@/lib/report-error";
import { ensureTelegramWebhook } from "@/lib/telegram-bot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Every hour: makes sure Telegram still calls our webhook, with our secret,
 * for both messages and taps on buttons. Nothing is sent when it already does.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const webhook = await ensureTelegramWebhook();
    await markJobDone("telegram-webhook");
    return Response.json({ webhook });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Telegram webhook check failed";
    reportError("[cron] telegram-webhook", error);
    return Response.json({ error: message }, { status: 500 });
  }
}
