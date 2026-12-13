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
import {
  formatTelegramDailyReview,
  notifyAdminTelegram,
} from "@/lib/notify";
import { expireUnconfirmedAppointments } from "@/lib/expire-pending";
import { createAdminClient } from "@/lib/supabase/admin";
import { CANONICAL_WORKSPACE_ID } from "@/lib/workspace";

const FIRST_AVAILABLE_LABEL = "Prvi slobodni";

export type DailyReviewResult =
  | { ok: true; sent: true }
  | { ok: true; sent: false; reason: "already_sent" | "telegram_unavailable" }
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

export const sendCanonicalDailyReview = async (): Promise<DailyReviewResult> => {
  const workspaceId = CANONICAL_WORKSPACE_ID;
  const today = todayInSalon();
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
  if (stampedOn === today) {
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

  let message: string;
  try {
    const composed = await composeDailyReview(admin, workspaceId, today, salonName);
    if (!composed.ok) {
      await releaseClaim();
      return composed;
    }
    message = composed.message;
  } catch (error) {
    await releaseClaim();
    throw error;
  }

  if (!(await notifyAdminTelegram(message))) {
    await releaseClaim();
    return { ok: true, sent: false, reason: "telegram_unavailable" };
  }

  const { error: completeError } = await admin
    .from("appointments")
    .update({ status: "completed" })
    .eq("workspace_id", workspaceId)
    .eq("status", "confirmed")
    .lt("start_time", toDateTime(tomorrow, "00:00").toISOString());
  if (completeError) return { ok: false, error: completeError.message };

  return { ok: true, sent: true };
};

const composeDailyReview = async (
  admin: ReturnType<typeof createAdminClient>,
  workspaceId: string,
  today: string,
  salonName: string,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> => {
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

  return {
    ok: true,
    message: formatTelegramDailyReview({
      salonName,
      dateKey: today,
      completed: done.length,
      noShow: todayAppointments.filter((item) => item.status === "no_show")
        .length,
      pending: todayAppointments.filter((item) => item.status === "pending")
        .length,
      earnings,
      staffEarnings: staffEarningsLine(done, services, staffNames),
      tomorrowCount: tomorrowConfirmed.length,
      ...(tomorrowFirst
        ? { tomorrowFirstTime: formatTime(new Date(tomorrowFirst.startTime)) }
        : {}),
    }),
  };
};
