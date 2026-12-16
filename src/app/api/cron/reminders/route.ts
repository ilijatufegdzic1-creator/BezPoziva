import { sendDueClientReminders } from "@/lib/send-client-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const isAuthorized = (request: Request) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization")?.trim() ?? "";
  return header === `Bearer ${secret}`;
};

/** Every 10 minutes: email reminders for appointments that reached their time. */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await sendDueClientReminders();
    return Response.json(result, {
      status: result.due > 0 && result.sent === 0 ? 500 : 200,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Reminders failed";
    console.error("[cron] reminders", error);
    return Response.json({ error: message }, { status: 500 });
  }
}
