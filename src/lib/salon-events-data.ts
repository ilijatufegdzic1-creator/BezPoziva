import "server-only";

import {
  type SalonEvent,
  type SalonEventFilter,
  type SalonEventMeta,
  type SalonEventType,
  isSalonEventType,
  salonEventFilterTypes,
} from "@/lib/salon-events";
import { createAdminClient } from "@/lib/supabase/admin";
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
 * Writes one row of the salon's "Obaveštenja". Never throws and never fails
 * the caller: what happened has already been saved, this only tells about it.
 */
export const recordSalonEvent = async (
  supabase: AdminClient,
  workspaceId: string,
  event: NewSalonEvent,
) => {
  try {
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
    if (error) console.error("[salon events] record", event.type, error.message);
  } catch (error) {
    console.error("[salon events] record", event.type, error);
  }
};

const SNAPSHOT_COLUMNS = `
  id, client_name, start_time,
  appointment_services(sort_order, services(name)),
  first_service:services!appointments_service_id_fkey(name),
  employee:employees!appointments_staff_id_fkey(name)
`;

type Named = { name: string | null } | null;

type SnapshotRow = {
  id: string;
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
    appointmentId: row.id,
    clientName: row.client_name ?? "",
    serviceName:
      linked.length > 0 ? linked.join(" + ") : (row.first_service?.name ?? ""),
    staffName: row.employee?.name ?? "",
    startTime: row.start_time,
  };
};

/**
 * Tells about something that happened to appointments, reading their names
 * and times as they stand now. Call it after the change is saved. Like
 * recordSalonEvent it never throws.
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
    const { data, error } = await supabase
      .from("appointments")
      .select(SNAPSHOT_COLUMNS)
      .eq("workspace_id", workspaceId)
      .in("id", ids);
    if (error) {
      console.error("[salon events] snapshot", type, error.message);
      return;
    }
    const rows = (data ?? []) as unknown as SnapshotRow[];
    if (rows.length === 0) return;
    const { error: insertError } = await supabase.from("salon_events").insert(
      rows.map((row) => {
        const snapshot = snapshotOf(row);
        return {
          workspace_id: workspaceId,
          type,
          appointment_id: snapshot.appointmentId,
          client_name: snapshot.clientName,
          service_name: snapshot.serviceName,
          staff_name: snapshot.staffName,
          start_time: snapshot.startTime,
          actor_name: extra.actorName?.trim() ?? "",
          meta: extra.meta ?? {},
        };
      }),
    );
    if (insertError) {
      console.error("[salon events] record", type, insertError.message);
    }
  } catch (error) {
    console.error("[salon events] record", type, error);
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
