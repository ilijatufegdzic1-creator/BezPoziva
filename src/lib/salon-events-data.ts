import { reportError } from "@/lib/report-error";
import "server-only";

import {
  type SalonEvent,
  type SalonEventFilter,
  type SalonEventMeta,
  type SalonEventType,
  isSalonEventType,
  salonEventFilterTypes,
} from "@/lib/salon-events";
import {
  countDemoSalonEventsSince,
  demoSalonEvents,
  sortEventsNewestFirst,
} from "@/lib/salon-events-demo";
import { formatTelegramNotice } from "@/lib/notify";
import { notifySalonTelegram } from "@/lib/salon-notify";
import { createAdminClient } from "@/lib/supabase/admin";
import { calendarLinkKeyboard } from "@/lib/telegram-actions";
import {
  type TelegramKind,
  telegramEventKind,
  telegramEventNotice,
} from "@/lib/telegram-notify";
import { readTelegramChoices } from "@/lib/telegram-notify-data";
import { isWorkspaceId } from "@/lib/tenant-host";

type AdminClient = ReturnType<typeof createAdminClient>;

/** How many rows the page takes at a time. */
export const SALON_EVENTS_PAGE = 30;

/** Older rows are deleted by the nightly cron. */
const KEEP_DAYS = 90;

export type NewSalonEvent = {
  type: SalonEventType;
  appointmentId?: string | null;
  clientName?: string;
  serviceName?: string;
  staffName?: string;
  startTime?: string | null;
  /** The employee who did it from their own page. */
  actorName?: string;
  meta?: SalonEventMeta;
};

/**
 * Whether rows are written for this salon. A client's salon keeps all of
 * them. Our own demo salons keep none: their page shows a made-up list (see
 * salon-events-demo), so nightly jobs do not fill the table forever. A
 * guest's copy of a demo keeps what the guest does in it, to show next to
 * the made-up list; those rows go when the copy is deleted.
 */
const keepsEvents = async (supabase: AdminClient, workspaceId: string) => {
  const { data, error } = await supabase
    .from("demo_workspaces")
    .select("kind")
    .eq("id", workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.kind === "client" || data?.kind === "sandbox";
};

/**
 * Writes one row of the salon's "Obaveštenja". Never throws and never fails
 * the caller: what happened has already been saved, this only tells about it.
 */
export const recordSalonEvent = async (
  supabase: AdminClient,
  workspaceId: string,
  event: NewSalonEvent,
) => {
  try {
    if (!(await keepsEvents(supabase, workspaceId))) return;
    const { error } = await supabase.from("salon_events").insert({
      workspace_id: workspaceId,
      type: event.type,
      appointment_id: event.appointmentId ?? null,
      client_name: event.clientName?.trim() ?? "",
      service_name: event.serviceName?.trim() ?? "",
      staff_name: event.staffName?.trim() ?? "",
      start_time: event.startTime ?? null,
      actor_name: event.actorName?.trim() ?? "",
      meta: event.meta ?? {},
    });
    if (error) reportError(`[salon events] record ${event.type}`, error.message);
  } catch (error) {
    reportError(`[salon events] record ${event.type}`, error);
  }
};

const SNAPSHOT_COLUMNS = `
  id, change_of, client_name, start_time,
  appointment_services(sort_order, services(name)),
  first_service:services!appointments_service_id_fkey(name),
  employee:employees!appointments_staff_id_fkey(name)
`;

type Named = { name: string | null } | null;

type SnapshotRow = {
  id: string;
  change_of: string | null;
  client_name: string | null;
  start_time: string | null;
  appointment_services: Array<{ sort_order: number; services: Named }> | null;
  first_service: Named;
  employee: Named;
};

const snapshotOf = (row: SnapshotRow) => {
  const linked = [...(row.appointment_services ?? [])]
    .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
    .map((item) => item.services?.name)
    .filter((name): name is string => Boolean(name));
  return {
    // A request for another time goes away with its answer; the appointment
    // stays, and erasing a client finds their events through it.
    appointmentId: row.change_of ?? row.id,
    clientName: row.client_name ?? "",
    serviceName:
      linked.length > 0 ? linked.join(" + ") : (row.first_service?.name ?? ""),
    staffName: row.employee?.name ?? "",
    startTime: row.start_time,
  };
};

/**
 * The Telegram message for the kinds that have none of their own where they
 * happen: a rating, and what an employee did from their own page. Sent only
 * to a salon that has turned that kind on.
 */
const tellOnTelegram = async (
  supabase: AdminClient,
  workspaceId: string,
  kind: TelegramKind,
  events: SalonEvent[],
) => {
  if (!(await readTelegramChoices(supabase, workspaceId))[kind]) return;
  // Loaded here, not at the top: staff-choice reaches back to this file.
  const { salonOrigin } = await import("@/lib/staff-choice");
  const keyboard = calendarLinkKeyboard(await salonOrigin(supabase, workspaceId));
  await Promise.all(
    events.map((event) => {
      const { title, lines } = telegramEventNotice(event);
      return notifySalonTelegram(
        workspaceId,
        kind,
        formatTelegramNotice(title, lines),
        keyboard,
      );
    }),
  );
};

/**
 * Tells about something that happened to appointments, reading their names
 * and times as they stand now: a row on "Obaveštenja", and for some kinds a
 * Telegram message. Call it after the change is saved. Like recordSalonEvent
 * it never throws.
 */
export const recordAppointmentEvents = async (
  supabase: AdminClient,
  workspaceId: string,
  appointmentIds: string[],
  type: SalonEventType,
  extra: { actorName?: string; meta?: SalonEventMeta } = {},
) => {
  const ids = [...new Set(appointmentIds.filter(Boolean))];
  if (ids.length === 0) return;
  try {
    const actorName = extra.actorName?.trim() ?? "";
    const meta = extra.meta ?? {};
    const telegramKind = telegramEventKind(type, actorName);
    const keeps = await keepsEvents(supabase, workspaceId);
    if (!keeps && !telegramKind) return;
    const { data, error } = await supabase
      .from("appointments")
      .select(SNAPSHOT_COLUMNS)
      .eq("workspace_id", workspaceId)
      .in("id", ids);
    if (error) {
      reportError(`[salon events] snapshot ${type}`, error.message);
      return;
    }
    const rows = (data ?? []) as unknown as SnapshotRow[];
    if (rows.length === 0) return;
    const snapshots = rows.map(snapshotOf);
    const write = async () => {
      if (!keeps) return;
      const { error: insertError } = await supabase.from("salon_events").insert(
        snapshots.map((snapshot) => ({
          workspace_id: workspaceId,
          type,
          appointment_id: snapshot.appointmentId,
          client_name: snapshot.clientName,
          service_name: snapshot.serviceName,
          staff_name: snapshot.staffName,
          start_time: snapshot.startTime,
          actor_name: actorName,
          meta,
        })),
      );
      if (insertError) {
        reportError(`[salon events] record ${type}`, insertError.message);
      }
    };
    const tell = async () => {
      if (!telegramKind) return;
      const createdAt = new Date().toISOString();
      await tellOnTelegram(
        supabase,
        workspaceId,
        telegramKind,
        snapshots.map((snapshot) => ({
          ...snapshot,
          id: snapshot.appointmentId,
          type,
          actorName,
          meta,
          createdAt,
        })),
      );
    };
    await Promise.all([write(), tell()]);
  } catch (error) {
    reportError(`[salon events] record ${type}`, error);
  }
};

/** recordAppointmentEvents for one appointment. */
export const recordAppointmentEvent = (
  supabase: AdminClient,
  workspaceId: string,
  appointmentId: string,
  type: SalonEventType,
  extra: { actorName?: string; meta?: SalonEventMeta } = {},
) => recordAppointmentEvents(supabase, workspaceId, [appointmentId], type, extra);

const EVENT_COLUMNS =
  "id, type, appointment_id, client_name, service_name, staff_name, start_time, actor_name, meta, created_at";

type EventRow = {
  id: string;
  type: string;
  appointment_id: string | null;
  client_name: string | null;
  service_name: string | null;
  staff_name: string | null;
  start_time: string | null;
  actor_name: string | null;
  meta: SalonEventMeta | null;
  created_at: string;
};

const mapEvent = (row: EventRow): SalonEvent | null =>
  isSalonEventType(row.type)
    ? {
        id: row.id,
        type: row.type,
        appointmentId: row.appointment_id,
        clientName: row.client_name ?? "",
        serviceName: row.service_name ?? "",
        staffName: row.staff_name ?? "",
        startTime: row.start_time,
        actorName: row.actor_name ?? "",
        meta: row.meta && typeof row.meta === "object" ? row.meta : {},
        createdAt: row.created_at,
      }
    : null;

/**
 * Where the next page starts: the time of the last row shown, and the rows
 * already shown that share that very time (several can be written at once).
 */
export type SalonEventsCursor = { before: string; skipIds: string[] };

export type SalonEventsPage = { events: SalonEvent[]; hasMore: boolean };

/** One page of the salon's events, newest first. */
export const listSalonEvents = async (
  supabase: AdminClient,
  workspaceId: string,
  filter: SalonEventFilter,
  cursor?: SalonEventsCursor,
): Promise<SalonEventsPage> => {
  let query = supabase
    .from("salon_events")
    .select(EVENT_COLUMNS)
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(SALON_EVENTS_PAGE + 1);
  const types = salonEventFilterTypes(filter);
  if (types) query = query.in("type", types);
  if (cursor && !Number.isNaN(new Date(cursor.before).getTime())) {
    query = query.lte("created_at", cursor.before);
    const skip = cursor.skipIds.filter(isWorkspaceId).slice(0, 200);
    if (skip.length > 0) query = query.not("id", "in", `(${skip.join(",")})`);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as EventRow[];
  return {
    events: rows
      .slice(0, SALON_EVENTS_PAGE)
      .map(mapEvent)
      .filter((event): event is SalonEvent => event !== null),
    hasMore: rows.length > SALON_EVENTS_PAGE,
  };
};

/** How many events are newer than the given moment. */
export const countSalonEventsSince = async (
  supabase: AdminClient,
  workspaceId: string,
  sinceIso: string,
) => {
  const { count, error } = await supabase
    .from("salon_events")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .gt("created_at", sinceIso);
  if (error) throw new Error(error.message);
  return count ?? 0;
};

/**
 * A demo salon's list: the made-up events of the last days, named after the
 * salon's own employees and services, together with what the guest has done
 * in their copy. Short enough to come whole, so it has no further pages.
 */
export const listDemoSalonEvents = async (
  supabase: AdminClient,
  workspaceId: string,
  filter: SalonEventFilter,
  nowMs: number,
): Promise<SalonEventsPage> => {
  const [staff, services, hours, own] = await Promise.all([
    supabase
      .from("employees")
      .select("id, name")
      .eq("workspace_id", workspaceId)
      .is("archived_at", null)
      .order("created_at"),
    supabase
      .from("services")
      .select("id, name, price")
      .eq("workspace_id", workspaceId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("salon_hours")
      .select("day, enabled")
      .eq("workspace_id", workspaceId),
    listSalonEvents(supabase, workspaceId, filter),
  ]);
  if (staff.error) throw new Error(staff.error.message);
  if (services.error) throw new Error(services.error.message);
  if (hours.error) throw new Error(hours.error.message);
  // Who does what, so an employee is named only with a service of their own.
  const staffIds = (staff.data ?? []).map((row) => String(row.id));
  const links =
    staffIds.length > 0
      ? await supabase
          .from("employee_services")
          .select("employee_id, service_id")
          .in("employee_id", staffIds)
      : { data: [], error: null };
  if (links.error) throw new Error(links.error.message);
  const doneBy = new Map<string, string[]>();
  for (const link of links.data ?? []) {
    const key = String(link.service_id);
    doneBy.set(key, [...(doneBy.get(key) ?? []), String(link.employee_id)]);
  }
  const types = salonEventFilterTypes(filter);
  const madeUp = demoSalonEvents({
    nowMs,
    staff: (staff.data ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name ?? ""),
    })),
    services: (services.data ?? []).map((row) => ({
      name: String(row.name ?? ""),
      price: String(row.price ?? ""),
      staffIds: doneBy.get(String(row.id)) ?? [],
    })),
    closedWeekdays: (hours.data ?? [])
      .filter((row) => row.enabled === false)
      .map((row) => Number(row.day)),
  }).filter((event) => !types || types.includes(event.type));
  return {
    events: sortEventsNewestFirst([...own.events, ...madeUp]),
    hasMore: false,
  };
};

/** The bell's number in a demo salon: made-up events and the guest's own. */
export const countDemoEventsSince = async (
  supabase: AdminClient,
  workspaceId: string,
  sinceIso: string,
  nowMs: number,
) =>
  countDemoSalonEventsSince(sinceIso, nowMs) +
  (await countSalonEventsSince(supabase, workspaceId, sinceIso));

/** Deletes events too old to be shown, in every salon. */
export const pruneSalonEvents = async () => {
  const supabase = createAdminClient();
  const cutoff = new Date(Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000);
  const { error } = await supabase
    .from("salon_events")
    .delete()
    .lt("created_at", cutoff.toISOString());
  if (error) throw new Error(error.message);
};
