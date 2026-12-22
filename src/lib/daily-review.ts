import {
  type Appointment,
  type Service,
  addCalendarDays,
  appointmentServicePrices,
  formatEarningsByCurrency,
  formatTime,
  mapServiceRow,
  parsePrice,
  SERVICE_SELECT_COLUMNS,
  sumPriceAmounts,
  todayInSalon,
  toDateKey,
  toDateTime,
} from "@/lib/booking";
import {
  APPOINTMENT_COLUMNS,
  mapAppointment,
  withAppointmentServices,
} from "@/lib/appointments-data";
import { formatTelegramDailyReview } from "@/lib/notify";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { recordSalonEvent } from "@/lib/salon-events-data";
import { notifySalonTelegram } from "@/lib/salon-notify";
import {
  closingTimeOn,
  pendingReviewDays,
  type ReviewHoursRow,
  reviewDueAt,
} from "@/lib/review-timing";
import { createAdminClient } from "@/lib/supabase/admin";

const FIRST_AVAILABLE_LABEL = "Prvi slobodni";

/** Why a day is closed without a message. */
export type QuietReason = "demo" | "closed_day";

export type DailyReviewResult =
  | { ok: true; sent: true }
  | {
      ok: true;
      sent: false;
      reason:
        | "already_sent"
        | "telegram_unavailable"
        | "no_telegram"
        | QuietReason;
    }
  | { ok: false; error: string };

const staffDisplayName = (
  staffId: string | null,
  staffNames: Map<string, string>,
) => {
  if (!staffId) return "";
  const name = staffNames.get(staffId)?.trim() ?? "";
  if (!name || name === FIRST_AVAILABLE_LABEL) return "";
  return name;
};

const formatStaffAmount = (prices: string[], mixedCurrency: boolean) => {
  const formatted = formatEarningsByCurrency(prices);
  if (mixedCurrency) return formatted;
  return formatted.replace(/\s+(RSD|EUR)\b/gi, "").trim();
};

const staffEarningsLine = (
  done: Appointment[],
  services: Service[],
  staffNames: Map<string, string>,
) => {
  const byName = new Map<string, string[]>();
  for (const item of done) {
    const name = staffDisplayName(item.staffId, staffNames);
    if (!name) continue;
    const prices = appointmentServicePrices(services, item);
    if (prices.length === 0) continue;
    const current = byName.get(name) ?? [];
    current.push(...prices);
    byName.set(name, current);
  }
  if (byName.size < 2) return "";
  const mixedCurrency =
    new Set(
      done
        .flatMap((item) => appointmentServicePrices(services, item))
        .map((price) => parsePrice(price).currency),
    ).size > 1;
  return [...byName.entries()]
    .sort((a, b) => {
      const byAmount = sumPriceAmounts(b[1]) - sumPriceAmounts(a[1]);
      if (byAmount !== 0) return byAmount;
      return a[0].localeCompare(b[0], "sr");
    })
    .map(([name, prices]) => `${name} ${formatStaffAmount(prices, mixedCurrency)}`)
    .join(" · ");
};

/**
 * Closes one salon's day: sends the Telegram summary once and marks the
 * day's confirmed appointments as completed. With `quiet` the day is closed
 * the same way but no message goes out (our demo salons, days off).
 */
export const sendDailyReview = async (
  workspaceId: string,
  today: string = todayInSalon(),
  quiet?: QuietReason,
): Promise<DailyReviewResult> => {
  const tomorrow = addCalendarDays(today, 1);
  const admin = createAdminClient();
  await expireUnconfirmedAppointments(workspaceId, admin);

  const { data: settings, error: settingsError } = await admin
    .from("site_settings")
    .select("salon_name, daily_review_on")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (settingsError) return { ok: false, error: settingsError.message };

  const stampedOn =
    typeof settings?.daily_review_on === "string"
      ? settings.daily_review_on.slice(0, 10)
      : "";
  if (stampedOn >= today) {
    return { ok: true, sent: false, reason: "already_sent" };
  }

  const { data: claimed, error: claimError } = await admin
    .from("site_settings")
    .update({ daily_review_on: today })
    .eq("workspace_id", workspaceId)
    .or(`daily_review_on.is.null,daily_review_on.lt.${today}`)
    .select("workspace_id");
  if (claimError) return { ok: false, error: claimError.message };
  if (!claimed?.length) {
    return { ok: true, sent: false, reason: "already_sent" };
  }

  const releaseClaim = () =>
    admin
      .from("site_settings")
      .update({ daily_review_on: stampedOn || null })
      .eq("workspace_id", workspaceId)
      .eq("daily_review_on", today);

  const salonName =
    typeof settings?.salon_name === "string" && settings.salon_name.trim()
      ? settings.salon_name.trim()
      : "Salon";

  let delivery: Awaited<ReturnType<typeof notifySalonTelegram>> = "no_target";
  let summary: DailySummary | null = null;
  if (!quiet) {
    let message: string;
    try {
      const composed = await composeDailyReview(
        admin,
        workspaceId,
        today,
        salonName,
      );
      if (!composed.ok) {
        await releaseClaim();
        return composed;
      }
      message = composed.message;
      summary = composed.summary;
    } catch (error) {
      await releaseClaim();
      throw error;
    }

    delivery = await notifySalonTelegram(workspaceId, "daily_review", message);
    if (delivery === "failed") {
      await releaseClaim();
      return { ok: true, sent: false, reason: "telegram_unavailable" };
    }
  }

  // A salon that has not connected Telegram still gets its day closed, so
  // its statistics do not depend on the notification.
  const { error: completeError } = await admin
    .from("appointments")
    .update({ status: "completed" })
    .eq("workspace_id", workspaceId)
    .eq("status", "confirmed")
    .lt("start_time", toDateTime(tomorrow, "00:00").toISOString());
  if (completeError) return { ok: false, error: completeError.message };

  // The same numbers on "Obaveštenja", with or without Telegram.
  if (summary) {
    await recordSalonEvent(admin, workspaceId, {
      type: "daily_review",
      meta: summary,
    });
  }

  if (quiet) return { ok: true, sent: false, reason: quiet };
  if (delivery === "no_target") {
    return { ok: true, sent: false, reason: "no_telegram" };
  }
  return { ok: true, sent: true };
};

type AdminClient = ReturnType<typeof createAdminClient>;
/** The day's numbers as "Obaveštenja" shows them. */
type DailySummary = { completed: number; noShow: number; earnings: string };
type ReviewWorkspace = { id: string; kind: "canonical" | "client" };

/** Demo salons and every client salon that is not switched off. */
const listReviewWorkspaces = async (
  admin: AdminClient,
): Promise<ReviewWorkspace[]> => {
  const [{ data: workspaces, error }, { data: accounts, error: accountError }] =
    await Promise.all([
      admin
        .from("demo_workspaces")
        .select("id, kind")
        .in("kind", ["canonical", "client"]),
      admin.from("salon_accounts").select("workspace_id, status"),
    ]);
  if (error) throw new Error(error.message);
  if (accountError) throw new Error(accountError.message);
  const ended = new Set(
    (accounts ?? [])
      .filter((item) => item.status === "ended")
      .map((item) => item.workspace_id as string),
  );
  return (workspaces ?? [])
    .map((item) => ({
      id: item.id as string,
      kind: item.kind as ReviewWorkspace["kind"],
    }))
    .filter((item) => !ended.has(item.id));
};

/** End of the last appointment still on the books for a day, if any. */
const lastAppointmentEnd = async (
  admin: AdminClient,
  workspaceId: string,
  dateKey: string,
) => {
  const { data, error } = await admin
    .from("appointments")
    .select("end_time")
    .eq("workspace_id", workspaceId)
    .not("status", "in", "(cancelled,no_show)")
    .gte("start_time", toDateTime(dateKey, "00:00").toISOString())
    .lt(
      "start_time",
      toDateTime(addCalendarDays(dateKey, 1), "00:00").toISOString(),
    )
    .order("end_time", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.end_time as string | undefined) ?? null;
};

const isDelivered = (result: DailyReviewResult) =>
  result.ok && (result.sent || result.reason !== "telegram_unavailable");

/**
 * Runs every 15 minutes. Each salon gets its review once its own working
 * day is over: closing time (or the end of the last appointment, if later)
 * plus a few minutes. Days off and our demo salons close without a message.
 */
export const sendAllDailyReviews = async (now: Date = new Date()) => {
  const admin = createAdminClient();
  const workspaces = await listReviewWorkspaces(admin);
  if (workspaces.length === 0) return [];

  const today = toDateKey(now);
  const yesterday = addCalendarDays(today, -1);
  const ids = workspaces.map((item) => item.id);
  const [
    { data: settingsRows, error: settingsError },
    { data: hoursRows, error: hoursError },
    { data: closedRows, error: closedError },
  ] = await Promise.all([
    admin
      .from("site_settings")
      .select("workspace_id, daily_review_on")
      .in("workspace_id", ids),
    admin
      .from("salon_hours")
      .select("workspace_id, day, enabled, start_time, end_time")
      .in("workspace_id", ids),
    admin
      .from("salon_closed_days")
      .select("workspace_id, closed_date")
      .in("workspace_id", ids)
      .gte("closed_date", yesterday)
      .lte("closed_date", today),
  ]);
  if (settingsError) throw new Error(settingsError.message);
  if (hoursError) throw new Error(hoursError.message);
  if (closedError) throw new Error(closedError.message);

  const stampedBy = new Map(
    (settingsRows ?? []).map((item) => [
      item.workspace_id as string,
      typeof item.daily_review_on === "string"
        ? item.daily_review_on.slice(0, 10)
        : "",
    ]),
  );

  const results: Array<
    { workspaceId: string; date: string } & DailyReviewResult
  > = [];
  // One salon at a time: a failure in one must not stop the rest.
  for (const workspace of workspaces) {
    // No settings row means the salon has no site yet: nothing to close.
    if (!stampedBy.has(workspace.id)) continue;
    const hours = ((hoursRows ?? []) as Array<
      ReviewHoursRow & { workspace_id: string }
    >).filter((item) => item.workspace_id === workspace.id);
    const closedDates = (closedRows ?? [])
      .filter((item) => item.workspace_id === workspace.id)
      .map((item) => String(item.closed_date).slice(0, 10));

    for (const dateKey of pendingReviewDays(
      today,
      stampedBy.get(workspace.id) ?? "",
    )) {
      try {
        const closing = closingTimeOn(dateKey, hours, closedDates);
        // Cheap check first; the late-appointment lookup only past closing.
        if (now < reviewDueAt(dateKey, closing)) break;
        if (closing !== null) {
          const lastEnd = await lastAppointmentEnd(admin, workspace.id, dateKey);
          if (now < reviewDueAt(dateKey, closing, lastEnd)) break;
        }
        const quiet: QuietReason | undefined =
          closing === null
            ? "closed_day"
            : workspace.kind === "canonical"
              ? "demo"
              : undefined;
        const result = await sendDailyReview(workspace.id, dateKey, quiet);
        results.push({ workspaceId: workspace.id, date: dateKey, ...result });
        // Keep the order: today waits until yesterday has gone out.
        if (!isDelivered(result)) break;
      } catch (error) {
        results.push({
          workspaceId: workspace.id,
          date: dateKey,
          ok: false,
          error: error instanceof Error ? error.message : "Daily review failed",
        });
        break;
      }
    }
  }
  return results;
};

const composeDailyReview = async (
  admin: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  today: string,
  salonName: string,
): Promise<
  | { ok: true; message: string; summary: DailySummary }
  | { ok: false; error: string }
> => {
  const tomorrow = addCalendarDays(today, 1);
  const startIso = toDateTime(today, "00:00").toISOString();
  const rangeEndIso = toDateTime(addCalendarDays(today, 2), "00:00").toISOString();
  const [
    { data: appointmentRows, error: appointmentError },
    { data: serviceRows, error: serviceError },
    { data: employeeRows, error: employeeError },
  ] = await Promise.all([
    admin
      .from("appointments")
      .select(APPOINTMENT_COLUMNS)
      .eq("workspace_id", workspaceId)
      .gte("start_time", startIso)
      .lt("start_time", rangeEndIso)
      .order("start_time", { ascending: true }),
    admin
      .from("services")
      .select(SERVICE_SELECT_COLUMNS)
      .eq("workspace_id", workspaceId),
    admin.from("employees").select("id, name").eq("workspace_id", workspaceId),
  ]);

  if (appointmentError) return { ok: false, error: appointmentError.message };
  if (serviceError) return { ok: false, error: serviceError.message };
  if (employeeError) return { ok: false, error: employeeError.message };

  const appointments = await withAppointmentServices(
    admin,
    ((appointmentRows ?? []) as Parameters<typeof mapAppointment>[0][]).map(
      mapAppointment,
    ),
    { prices: true },
  );
  const services = (serviceRows ?? []).map((item) =>
    mapServiceRow(item as Parameters<typeof mapServiceRow>[0]),
  );
  const staffNames = new Map(
    (employeeRows ?? []).map((item) => [
      item.id as string,
      item.name as string,
    ]),
  );

  const todayAppointments = appointments.filter(
    (item) => toDateKey(new Date(item.startTime)) === today,
  );
  const tomorrowConfirmed = appointments.filter(
    (item) =>
      toDateKey(new Date(item.startTime)) === tomorrow &&
      item.status === "confirmed",
  );
  const done = todayAppointments.filter(
    (item) => item.status === "confirmed" || item.status === "completed",
  );
  const earnings = formatEarningsByCurrency(
    done.flatMap((item) => appointmentServicePrices(services, item)),
  );
  const tomorrowFirst = tomorrowConfirmed[0];
  const noShow = todayAppointments.filter(
    (item) => item.status === "no_show",
  ).length;

  return {
    ok: true,
    summary: { completed: done.length, noShow, earnings },
    message: formatTelegramDailyReview({
      salonName,
      dateKey: today,
      completed: done.length,
      noShow,
      pending: todayAppointments.filter((item) => item.status === "pending")
        .length,
      unassigned: done.filter((item) => !item.staffId).length,
      earnings,
      staffEarnings: staffEarningsLine(done, services, staffNames),
      tomorrowCount: tomorrowConfirmed.length,
      ...(tomorrowFirst
        ? { tomorrowFirstTime: formatTime(new Date(tomorrowFirst.startTime)) }
        : {}),
    }),
  };
};
