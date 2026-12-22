import { linkedServiceIds, serviceNamesByIds } from "@/lib/appointment-services";
import { holdClaim } from "@/lib/claim-lease";
import {
  CLIENT_REMINDER_MAX_LEAD_MS,
  type ClientReminder,
  isClientReminderDue,
  parseClientReminder,
} from "@/lib/client-reminder";
import {
  type ReviewSettings,
  REVIEW_SETTINGS_COLUMNS,
  reviewSettingsFromRow,
} from "@/lib/booking-rules";
import { manageAppointmentPath } from "@/lib/manage-token";
import { formatReminderGuestEmail, sendGuestEmail } from "@/lib/notify";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/paginate";

type AdminClient = ReturnType<typeof createAdminClient>;

const FIRST_AVAILABLE_LABEL = "Prvi slobodni";

export type ClientSalon = {
  id: string;
  reminder: ClientReminder;
  reviews: ReviewSettings;
  name: string;
  address: string;
  phone: string;
  email: string;
  host: string;
};

export type ClientRemindersResult = {
  due: number;
  sent: number;
  /** Did not go out this time; the next run tries again. */
  failed: number;
  /** The address is no good: not tried again. */
  rejected: number;
};

/**
 * No email is started after this long. A run is cut off at five minutes, and
 * one cut off mid-email would leave a claim with nothing sent; the next run
 * takes the rest.
 */
export const EMAIL_RUN_BUDGET_MS = 4 * 60 * 1000;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * Client salons that are active: the only ones whose clients get emails on a
 * schedule. Our demos and the visitors' sandboxes are left out on purpose:
 * people type made-up or other people's addresses there.
 */
export const listClientSalons = async (
  admin: AdminClient,
): Promise<ClientSalon[]> => {
  const [workspaces, accounts] = await Promise.all([
    admin.from("demo_workspaces").select("id").eq("kind", "client"),
    admin.from("salon_accounts").select("workspace_id").eq("status", "active"),
  ]);
  if (workspaces.error) throw new Error(workspaces.error.message);
  if (accounts.error) throw new Error(accounts.error.message);
  const active = new Set(
    (accounts.data ?? []).map((row) => row.workspace_id as string),
  );
  const ids = (workspaces.data ?? [])
    .map((row) => row.id as string)
    .filter((id) => active.has(id));
  if (ids.length === 0) return [];

  const [settings, hosts] = await Promise.all([
    admin
      .from("site_settings")
      .select(
        `workspace_id, client_reminder, salon_name, address, contact_phone, contact_email, ${REVIEW_SETTINGS_COLUMNS}`,
      )
      .in("workspace_id", ids),
    admin
      .from("workspace_hosts")
      .select("workspace_id, host, is_primary")
      .in("workspace_id", ids),
  ]);
  if (settings.error) throw new Error(settings.error.message);
  if (hosts.error) throw new Error(hosts.error.message);

  const hostOf = new Map<string, string>();
  for (const row of hosts.data ?? []) {
    const id = row.workspace_id as string;
    if (row.is_primary === true || !hostOf.has(id)) hostOf.set(id, text(row.host));
  }

  return ((settings.data ?? []) as unknown as Record<string, unknown>[]).map(
    (row) => ({
      id: row.workspace_id as string,
      reminder: parseClientReminder(row.client_reminder),
      reviews: reviewSettingsFromRow(row),
      name: text(row.salon_name),
      address: text(row.address),
      phone: text(row.contact_phone),
      email: text(row.contact_email),
      host: hostOf.get(row.workspace_id as string) ?? "",
    }),
  );
};

const staffName = async (admin: AdminClient, staffId: string | null) => {
  if (!staffId) return "";
  const { data, error } = await admin
    .from("employees")
    .select("name")
    .eq("id", staffId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const name = text(data?.name);
  return name === FIRST_AVAILABLE_LABEL ? "" : name;
};

/**
 * Emails every client whose confirmed appointment has reached its salon's
 * reminder time. Each appointment is claimed (reminder_sent_at) before its
 * email goes, so overlapping runs never send it twice; a failed send is
 * released and tried again on the next run, unless the address itself is bad.
 */
export const sendDueClientReminders = async (): Promise<ClientRemindersResult> => {
  const admin = createAdminClient();
  const salons = (await listClientSalons(admin)).filter(
    (salon) => salon.reminder !== "off",
  );
  const result: ClientRemindersResult = {
    due: 0,
    sent: 0,
    failed: 0,
    rejected: 0,
  };
  if (salons.length === 0) return result;

  const salonById = new Map(salons.map((salon) => [salon.id, salon]));
  const now = Date.now();
  // Read to the end: many of these are not due yet, or never will be, and
  // must not push out the ones that are.
  const rows = await fetchAllPages((from, to) =>
    admin
      .from("appointments")
      .select(
        "id, workspace_id, service_id, staff_id, email, start_time, confirmed_at, manage_token",
      )
      .in("workspace_id", [...salonById.keys()])
      .eq("status", "confirmed")
      .neq("email", "")
      .is("reminder_sent_at", null)
      .gt("start_time", new Date(now).toISOString())
      .lte(
        "start_time",
        new Date(now + CLIENT_REMINDER_MAX_LEAD_MS).toISOString(),
      )
      .order("start_time")
      .order("id")
      .range(from, to),
  );

  for (const row of rows) {
    if (Date.now() - now > EMAIL_RUN_BUDGET_MS) break;
    const salon = salonById.get(row.workspace_id as string);
    const email = text(row.email);
    const startTime = row.start_time as string;
    const confirmedAt = text(row.confirmed_at);
    if (!salon || !email) continue;
    if (
      !isClientReminderDue({
        setting: salon.reminder,
        startMs: new Date(startTime).getTime(),
        confirmedAtMs: confirmedAt ? new Date(confirmedAt).getTime() : null,
        nowMs: now,
      })
    ) {
      continue;
    }
    result.due += 1;

    // Claim it; the start must still be the one read above, so a move made
    // in between is reminded of its new time on the next run instead.
    const claimedAt = new Date().toISOString();
    const endClaim = await holdClaim(admin, {
      workspaceId: salon.id,
      appointmentId: row.id as string,
      column: "reminder_sent_at",
      claimedAt,
    });
    const { data: claimed, error: claimError } = await admin
      .from("appointments")
      .update({ reminder_sent_at: claimedAt })
      .eq("id", row.id as string)
      .eq("status", "confirmed")
      .eq("start_time", startTime)
      .is("reminder_sent_at", null)
      .select("id");
    if (claimError || !claimed?.length) {
      await endClaim();
      continue;
    }

    let outcome: Awaited<ReturnType<typeof sendGuestEmail>> = "failed";
    try {
      const [serviceIds, staff] = await Promise.all([
        linkedServiceIds(admin, row.id as string, row.service_id as string),
        staffName(admin, (row.staff_id as string | null) ?? null),
      ]);
      const serviceName = await serviceNamesByIds(admin, serviceIds);
      const token = text(row.manage_token);
      const salonName = salon.name || "Salon";
      outcome = await sendGuestEmail({
        to: email,
        subject: `${salonName}: podsetnik za termin`,
        text: formatReminderGuestEmail({
          serviceName,
          startTime,
          staffName: staff || undefined,
          address: salon.address,
          salonPhone: salon.phone,
          manageUrl:
            token && salon.host
              ? `https://${salon.host}${manageAppointmentPath(token)}`
              : undefined,
        }),
        replyTo: salon.email,
        fromName: salon.name,
      });
    } catch (sendError) {
      reportError("[reminders] compose", sendError);
    }

    if (outcome !== "failed") {
      result[outcome] += 1;
      await endClaim();
      continue;
    }
    result.failed += 1;
    await admin
      .from("appointments")
      .update({ reminder_sent_at: null })
      .eq("id", row.id as string)
      .eq("reminder_sent_at", claimedAt);
    await endClaim();
  }

  return result;
};
