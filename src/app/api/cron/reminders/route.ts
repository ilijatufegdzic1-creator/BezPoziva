import { sendDueClientReminders } from "@/lib/send-client-reminders";
import { sendDueStaffReminders } from "@/lib/send-staff-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const isAuthorized = (request: Request) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization")?.trim() ?? "";
  return header === `Bearer ${secret}`;
};

/**
 * Every 10 minutes: email reminders to clients whose appointment reached its
 * reminder time, and Telegram reminders to owners to pick an employee for a
 * confirmed appointment that starts within two hours and still has none.
 */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // One kind failing must not hold back the other.
  const [clients, staff] = await Promise.allSettled([
    sendDueClientReminders(),
    sendDueStaffReminders(),
  ]);
  for (const [name, outcome] of [
    ["clients", clients],
    ["staff", staff],
  ] as const) {
    if (outcome.status === "rejected") {
      console.error(`[cron] reminders ${name}`, outcome.reason);
    }
  }
  const message = (reason: unknown) =>
    reason instanceof Error ? reason.message : "Reminders failed";

  const failed =
    clients.status === "rejected" ||
    staff.status === "rejected" ||
    (clients.value.due > 0 && clients.value.sent === 0) ||
    (staff.value.due > 0 && staff.value.sent === 0 && staff.value.failed > 0);
  return Response.json(
    {
      ...(clients.status === "fulfilled"
        ? clients.value
        : { error: message(clients.reason) }),
      staff:
        staff.status === "fulfilled"
          ? staff.value
          : { error: message(staff.reason) },
    },
    { status: failed ? 500 : 200 },
  );
}
