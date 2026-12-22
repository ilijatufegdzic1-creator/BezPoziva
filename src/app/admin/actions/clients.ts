"use server";

import {
  type AppointmentStatus,
  appointmentServiceLabel,
  appointmentServicePrices,
  formatDayLabel,
  formatTime,
  normalizeDateKey,
  normalizePhone,
  shortDayLabel,
  sumPrices,
  toDateKey,
} from "@/lib/booking";
import {
  type ClientLoyalty,
  type LoyaltyCurrency,
  type LoyaltySettings,
  LOYALTY_MAX_GOAL,
  LOYALTY_MAX_REWARD,
  LOYALTY_MAX_TEXT,
  LOYALTY_MAX_TITLE,
} from "@/lib/loyalty";
import {
  type AdminScope,
  adminScope,
  adminWriteScope,
} from "@/lib/admin/scope";
import {
  fetchClientLoyalty,
  getEmployees,
  getServices,
  readLoyaltySettings,
} from "@/lib/admin/catalog";
import {
  APPOINTMENT_WITH_PRICES_COLUMNS,
  mapAppointmentWithServices,
} from "@/lib/appointments-data";
import {
  type BookingRules,
  BOOKING_RULES_COLUMNS,
  bookingRulesFromRow,
  isBookingPaused,
  parseRuleNumber,
} from "@/lib/booking-rules";
import { countNoShows, readBookingRules } from "@/lib/booking-rules-data";
import { writeClientNote } from "@/lib/client-notes";
import { refused } from "@/lib/refused";
import { reportError } from "@/lib/report-error";

export type ClientSummary = {
  phone: string;
  names: string[];
  emails: string[];
  reserved: number;
  showedUp: number;
  noShow: number;
  avgDays: number | null;
  daysSinceLast: number;
  lastVisit: {
    when: string;
    /** Short date, e.g. "13. dec". */
    day: string;
    /** The newest appointment is still ahead, so "N days ago" does not apply. */
    upcoming: boolean;
    serviceName: string;
  };
  loyalty: ClientLoyalty | null;
};

/**
 * The key clients are grouped by, the same one the database keeps in
 * appointments.phone_key: digits only with 381 turned into a leading 0, or
 * the text as typed when it has no digits at all.
 */
const clientPhoneKey = (value: string) =>
  normalizePhone(value) || value.trim();

const CLIENT_PAGE_SIZE = 10;

export type ClientsPageResult = {
  clients: ClientSummary[];
  hasMore: boolean;
};

type ClientPageRow = {
  phone: string;
  names: string[] | null;
  emails: string[] | null;
  reserved: number;
  showed_up: number;
  no_show: number;
  last_start: string;
  service_name: string | null;
  avg_days: number | null;
  days_since: number | null;
  has_more: boolean;
};

export type ClientSuggestion = { name: string; phone: string; email: string };

/**
 * A few clients matching what is being typed into „Novi termin“, so a
 * regular is picked instead of typed again. Empty for under two letters.
 */
export const searchClients = async (
  query: string,
): Promise<ClientSuggestion[]> => {
  const typed = query.trim().slice(0, 60);
  if (typed.length < 2) return [];
  const { supabase, workspaceId } = await adminScope();
  const { data, error } = await supabase.rpc("list_clients", {
    p_workspace_id: workspaceId,
    p_query: typed,
    p_limit: 5,
    p_offset: 0,
    p_sort: "recent",
  });
  if (error) throw new Error(error.message);
  return ((data ?? []) as ClientPageRow[])
    .map((row) => ({
      name: row.names?.[0]?.trim() ?? "",
      phone: row.phone,
      email: row.emails?.[0]?.trim() ?? "",
    }))
    .filter((row) => row.name);
};

export type ClientSort = "recent" | "rewards";

export const getClientsPage = async ({
  query = "",
  offset = 0,
  sort = "recent",
}: {
  query?: string;
  offset?: number;
  sort?: ClientSort;
} = {}): Promise<ClientsPageResult> => {
  const { supabase, workspaceId } = await adminScope();
  const { data, error } = await supabase.rpc("list_clients", {
    p_workspace_id: workspaceId,
    p_query: query,
    p_limit: CLIENT_PAGE_SIZE,
    p_offset: offset,
    p_sort: sort === "rewards" ? "rewards" : "recent",
  });
  if (error) throw new Error(error.message);

  const rows = (data ?? []) as ClientPageRow[];
  const now = Date.now();
  const today = toDateKey(new Date(now));
  const loyaltyByPhone = await fetchClientLoyalty(
    supabase,
    workspaceId,
    rows.map((row) => row.phone),
  );
  return {
    hasMore: rows.some((row) => row.has_more),
    clients: rows.map((row) => {
      const start = new Date(row.last_start);
      const startKey = toDateKey(start);
      return {
        phone: row.phone,
        names: row.names?.length ? row.names : ["Klijent"],
        emails: row.emails ?? [],
        reserved: row.reserved,
        showedUp: row.showed_up,
        noShow: row.no_show,
        avgDays: row.avg_days,
        daysSinceLast: Math.max(0, row.days_since ?? 0),
        lastVisit: {
          when: `${formatDayLabel(startKey).date} ${formatTime(start)}`,
          day: shortDayLabel(startKey, today),
          upcoming: start.getTime() > now,
          serviceName: row.service_name?.trim() || "Usluga",
        },
        loyalty: loyaltyByPhone.get(row.phone) ?? null,
      };
    }),
  };
};

export type ClientHistoryState =
  | "done"
  | "upcoming"
  | "pending"
  | "unconfirmed"
  | "no_show"
  | "cancelled";

export type ClientHistoryItem = {
  id: string;
  /** Short date, e.g. "13. dec". */
  day: string;
  service: string;
  /** Empty when the appointment has no employee. */
  employee: string;
  /** What the booked services cost then; empty when there is none to show. */
  price: string;
  state: ClientHistoryState;
};

export type ClientHistoryPage = {
  items: ClientHistoryItem[];
  hasMore: boolean;
};

export type ClientCard = {
  phone: string;
  names: string[];
  emails: string[];
  reserved: number;
  showedUp: number;
  noShow: number;
  avgDays: number | null;
  /** Days since the last appointment the client came to; null if none yet. */
  daysSinceVisit: number | null;
  loyalty: ClientLoyalty | null;
  /** What the salon gives for a full card, as written in the program. */
  loyaltyReward: string;
  history: ClientHistoryItem[];
  historyHasMore: boolean;
  /** What the salon wrote down about this client; only the salon sees it. */
  note: string;
  /**
   * Set while the client cannot book online because of missed appointments:
   * how many count, and how many the salon allows.
   */
  bookingPause: { noShows: number; after: number } | null;
};

const CLIENT_HISTORY_PAGE_SIZE = 30;
const CLIENT_VISITS_CHUNK = 1000;
const MAX_CLIENT_KEY_LENGTH = 60;

type ScopeClient = AdminScope["supabase"];

type ClientVisitRow = {
  client_name: string | null;
  email: string | null;
  status: string;
  start_time: string;
};

const cameToAppointment = (status: string, startMs: number, now: number) =>
  status === "completed" || (status === "confirmed" && startMs < now);

const historyState = (
  status: AppointmentStatus,
  startMs: number,
  now: number,
): ClientHistoryState => {
  if (status === "cancelled") return "cancelled";
  if (status === "no_show") return "no_show";
  if (status === "completed") return "done";
  if (status === "confirmed") return startMs < now ? "done" : "upcoming";
  return startMs < now ? "unconfirmed" : "pending";
};

const dayNumber = (dateKey: string) => {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
};

/** Every appointment of one client, newest first: only what the totals need. */
const readClientVisits = async (
  supabase: ScopeClient,
  workspaceId: string,
  phoneKey: string,
) => {
  const rows: ClientVisitRow[] = [];
  for (;;) {
    const { data, error, count } = await supabase
      .from("appointments")
      .select("client_name, email, status, start_time", { count: "exact" })
      .eq("workspace_id", workspaceId)
      // A request for another time is not one more appointment.
      .is("change_of", null)
      .eq("phone_key", phoneKey)
      .order("start_time", { ascending: false })
      .order("id")
      .range(rows.length, rows.length + CLIENT_VISITS_CHUNK - 1);
    if (error) throw new Error(error.message);
    const chunk = (data ?? []) as ClientVisitRow[];
    rows.push(...chunk);
    if (chunk.length === 0 || rows.length >= (count ?? 0)) return rows;
  }
};

const readClientHistory = async (
  supabase: ScopeClient,
  workspaceId: string,
  phoneKey: string,
  offset: number,
): Promise<ClientHistoryPage> => {
  // One row past the page tells whether there is more to show.
  const [{ data, error }, services, employees] = await Promise.all([
    supabase
      .from("appointments")
      .select(APPOINTMENT_WITH_PRICES_COLUMNS)
      .eq("workspace_id", workspaceId)
      .is("change_of", null)
      .eq("phone_key", phoneKey)
      .order("start_time", { ascending: false })
      .order("id")
      .range(offset, offset + CLIENT_HISTORY_PAGE_SIZE),
    getServices(workspaceId, { withArchived: true }),
    getEmployees(workspaceId, { withArchived: true }),
  ]);
  if (error) throw new Error(error.message);

  const rows = (data ?? []) as unknown as Parameters<
    typeof mapAppointmentWithServices
  >[0][];
  const now = Date.now();
  const today = toDateKey(new Date(now));
  const employeeNames = new Map(employees.map((item) => [item.id, item.name]));
  return {
    hasMore: rows.length > CLIENT_HISTORY_PAGE_SIZE,
    items: rows.slice(0, CLIENT_HISTORY_PAGE_SIZE).map((row) => {
      const appointment = mapAppointmentWithServices(row);
      const start = new Date(appointment.startTime);
      const state = historyState(appointment.status, start.getTime(), now);
      const missed =
        state === "cancelled" || state === "no_show" || state === "unconfirmed";
      return {
        id: appointment.id,
        day: shortDayLabel(toDateKey(start), today),
        service: appointmentServiceLabel(services, appointment),
        employee: appointment.staffId
          ? (employeeNames.get(appointment.staffId) ?? "")
          : "",
        price: missed
          ? ""
          : sumPrices(appointmentServicePrices(services, appointment)),
        state,
      };
    }),
  };
};

/**
 * One client's card: the same grouping by phone and the same counting as
 * list_clients, but over every appointment of that phone, however old.
 * Null when the phone has no appointments in this salon.
 */
export const getClientCard = async (
  phone: string,
): Promise<ClientCard | null> => {
  const phoneKey = clientPhoneKey(String(phone ?? ""));
  if (!phoneKey || phoneKey.length > MAX_CLIENT_KEY_LENGTH) return null;
  const { supabase, workspaceId } = await adminScope();
  const readPause = async () => {
    const rules = await readBookingRules(supabase, workspaceId);
    if (!rules.noShowPauseEnabled) return null;
    const noShows = await countNoShows(supabase, workspaceId, phoneKey);
    return isBookingPaused(rules, noShows)
      ? { noShows, after: rules.noShowPauseAfter }
      : null;
  };
  const [visits, history, loyaltyByPhone, settings, note, bookingPause] =
    await Promise.all([
    readClientVisits(supabase, workspaceId, phoneKey),
    readClientHistory(supabase, workspaceId, phoneKey, 0),
    fetchClientLoyalty(supabase, workspaceId, [phoneKey]),
    readLoyaltySettings(supabase, workspaceId),
    supabase
      .from("client_notes")
      .select("note")
      .eq("workspace_id", workspaceId)
      .eq("phone_key", phoneKey)
      .maybeSingle(),
    readPause(),
  ]);
  if (note.error) throw new Error(note.error.message);
  if (visits.length === 0) return null;

  const now = Date.now();
  const today = dayNumber(toDateKey(new Date(now)));
  const names = new Set<string>();
  const emails = new Set<string>();
  let showedUp = 0;
  let noShow = 0;
  let lastVisitDay: number | null = null;
  for (const row of visits) {
    names.add(row.client_name?.trim() || "Klijent");
    const email = row.email?.trim();
    if (email) emails.add(email);
    const startMs = new Date(row.start_time).getTime();
    if (cameToAppointment(row.status, startMs, now)) {
      showedUp += 1;
      // Rows are newest first, so the first one found is the last visit.
      lastVisitDay ??= dayNumber(toDateKey(new Date(startMs)));
    }
    if (row.status === "no_show") noShow += 1;
  }
  const reserved = visits.length;
  const newestDay = dayNumber(toDateKey(new Date(visits[0].start_time)));
  const oldestDay = dayNumber(
    toDateKey(new Date(visits[visits.length - 1].start_time)),
  );
  const sorted = (values: Set<string>) =>
    [...values].sort((a, b) => a.localeCompare(b, "sr-Latn"));

  return {
    phone: phoneKey,
    names: sorted(names),
    emails: sorted(emails),
    reserved,
    showedUp,
    noShow,
    avgDays:
      reserved >= 2
        ? Math.round((newestDay - oldestDay) / (reserved - 1))
        : null,
    daysSinceVisit:
      lastVisitDay == null ? null : Math.max(0, today - lastVisitDay),
    loyalty: loyaltyByPhone.get(phoneKey) ?? null,
    loyaltyReward: settings.reward,
    history: history.items,
    historyHasMore: history.hasMore,
    note: ((note.data?.note as string | null) ?? "").trim(),
    bookingPause,
  };
};

/**
 * Lets a client paused for missed appointments book online again: the
 * no-shows so far stop counting, later ones count from zero.
 */
export const allowClientBooking = async (phone: string) => {
  const phoneKey = clientPhoneKey(String(phone ?? ""));
  if (!phoneKey || phoneKey.length > MAX_CLIENT_KEY_LENGTH) {
    return { ok: false as const, error: "Nepoznat klijent." };
  }
  const { supabase, workspaceId } = await adminWriteScope({ publicData: false });
  const { error } = await supabase.from("client_notes").upsert(
    {
      workspace_id: workspaceId,
      phone_key: phoneKey,
      no_show_reset_at: new Date().toISOString(),
    },
    { onConflict: "workspace_id,phone_key" },
  );
  if (error) return refused("[clients] allowClientBooking", error);
  return { ok: true as const };
};

/** Saves the salon's note on a client; an empty note removes it. */
export const saveClientNote = async (phone: string, note: string) => {
  const { supabase, workspaceId } = await adminWriteScope({ publicData: false });
  return writeClientNote(supabase, workspaceId, phone, note);
};

/**
 * Erases a client: name, phone, email, notes, stamps and ratings. Their
 * appointments stay in the calendar and the numbers without them.
 */
export const eraseClient = async (phone: string) => {
  const phoneKey = clientPhoneKey(String(phone ?? ""));
  if (!phoneKey || phoneKey.length > MAX_CLIENT_KEY_LENGTH) {
    return { ok: false as const, error: "Nepoznat klijent." };
  }
  const { supabase, workspaceId } = await adminWriteScope({ publicData: false });
  const { data, error } = await supabase.rpc("erase_client", {
    p_workspace_id: workspaceId,
    p_phone_key: phoneKey,
  });
  if (error) {
    reportError("[eraseClient]", error.message);
    return {
      ok: false as const,
      error: "Brisanje nije uspelo. Pokušajte ponovo.",
    };
  }
  if (data === "upcoming") {
    return {
      ok: false as const,
      error: "Klijent ima termin koji tek dolazi. Prvo otkažite taj termin.",
    };
  }
  if (data !== "erased") {
    return { ok: false as const, error: "Klijent nije pronađen." };
  }
  return { ok: true as const };
};

/** The next appointments of a client's history, after the `offset` shown. */
export const getClientHistory = async (
  phone: string,
  offset: number,
): Promise<ClientHistoryPage> => {
  const phoneKey = clientPhoneKey(String(phone ?? ""));
  const from = Number.isInteger(offset) && offset > 0 ? offset : 0;
  if (!phoneKey || phoneKey.length > MAX_CLIENT_KEY_LENGTH) {
    return { items: [], hasMore: false };
  }
  const { supabase, workspaceId } = await adminScope();
  return readClientHistory(supabase, workspaceId, phoneKey, from);
};

export const getLoyaltySettings = async (): Promise<LoyaltySettings> => {
  const { supabase, workspaceId } = await adminScope();
  return readLoyaltySettings(supabase, workspaceId);
};

export const saveLoyaltySettings = async (input: {
  enabled: boolean;
  startsOn: string;
  endsOn: string;
  moneyPerPoint: number | null;
  currency: LoyaltyCurrency;
  pointsGoal: number | null;
  reward: string;
  title: string;
  text: string;
}) => {
  const startsOn = input.startsOn ? normalizeDateKey(input.startsOn) : null;
  const endsOn = input.endsOn ? normalizeDateKey(input.endsOn) : null;
  if (input.startsOn && !startsOn) {
    return { ok: false as const, error: "Neispravan datum početka." };
  }
  if (input.endsOn && !endsOn) {
    return { ok: false as const, error: "Neispravan datum završetka." };
  }
  if (startsOn && endsOn && endsOn < startsOn) {
    return {
      ok: false as const,
      error: "Datum završetka mora biti posle datuma početka.",
    };
  }
  const rate =
    input.moneyPerPoint != null && Number.isFinite(input.moneyPerPoint)
      ? input.moneyPerPoint
      : null;
  if (rate != null && rate <= 0) {
    return { ok: false as const, error: "Iznos za 1 pečat mora biti veći od 0." };
  }
  const goal = input.pointsGoal;
  if (
    goal != null &&
    (!Number.isInteger(goal) || goal < 1 || goal > LOYALTY_MAX_GOAL)
  ) {
    return {
      ok: false as const,
      error: `Broj pečata do nagrade mora biti od 1 do ${LOYALTY_MAX_GOAL}.`,
    };
  }
  const reward = input.reward.trim().slice(0, LOYALTY_MAX_REWARD);
  const title = input.title.trim().slice(0, LOYALTY_MAX_TITLE);
  const text = input.text.trim().slice(0, LOYALTY_MAX_TEXT);
  if (input.enabled) {
    if (rate == null) {
      return { ok: false as const, error: "Unesite iznos za 1 pečat." };
    }
    if (goal == null) {
      return { ok: false as const, error: "Unesite broj pečata do nagrade." };
    }
    if (!reward) return { ok: false as const, error: "Unesite nagradu." };
  }
  const currency: LoyaltyCurrency = input.currency === "EUR" ? "EUR" : "RSD";

  const { supabase, workspaceId } = await adminWriteScope();
  const { error } = await supabase
    .from("site_settings")
    .update({
      loyalty_enabled: input.enabled,
      loyalty_starts_on: startsOn,
      loyalty_ends_on: endsOn,
      loyalty_money_per_point: rate,
      loyalty_currency: currency,
      loyalty_points_goal: goal,
      loyalty_reward: reward || null,
      loyalty_title: title || null,
      loyalty_text: text || null,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);
  if (error) return refused("[clients] saveLoyaltySettings", error);
  return {
    ok: true as const,
    settings: await readLoyaltySettings(supabase, workspaceId),
  };
};

export const redeemLoyaltyReward = async (phone: string) => {
  const phoneKey = clientPhoneKey(String(phone ?? ""));
  if (!phoneKey) return { ok: false as const, error: "Nepoznat klijent." };
  const { supabase, workspaceId } = await adminWriteScope({ publicData: false });
  const { data, error } = await supabase.rpc("redeem_loyalty_reward", {
    p_workspace_id: workspaceId,
    p_phone_key: phoneKey,
  });
  if (error) return refused("[clients] redeemLoyaltyReward", error);
  if (data !== true) {
    return { ok: false as const, error: "Klijent još nema dovoljno pečata." };
  }
  const loyalty = await fetchClientLoyalty(supabase, workspaceId, [phoneKey]);
  return { ok: true as const, loyalty: loyalty.get(phoneKey) ?? null };
};

/** The „Pravila“ tab: the monthly limit of cancellations and the pause. */
export const getBookingRules = async (): Promise<BookingRules> => {
  const { supabase, workspaceId } = await adminScope();
  return readBookingRules(supabase, workspaceId);
};

/**
 * Each rule's switch and its number. Only what is passed changes, so a
 * switch saves the moment it is flipped.
 */
export const updateBookingRules = async (input: Partial<BookingRules>) => {
  const patch: Record<string, boolean | number> = {};
  const flags = [
    ["cancelLimitEnabled", "cancel_limit_enabled"],
    ["noShowPauseEnabled", "no_show_pause_enabled"],
  ] as const;
  for (const [key, column] of flags) {
    const value = input[key];
    if (typeof value === "boolean") patch[column] = value;
  }
  const numbers = [
    ["cancelLimitPerMonth", "cancel_limit_per_month"],
    ["noShowPauseAfter", "no_show_pause_after"],
  ] as const;
  for (const [key, column] of numbers) {
    if (input[key] === undefined) continue;
    const value = parseRuleNumber(key, input[key]);
    if (value === null) {
      return { ok: false as const, error: "Unesite broj u dozvoljenom opsegu." };
    }
    patch[column] = value;
  }
  if (Object.keys(patch).length === 0) {
    return { ok: false as const, error: "Nema šta da se sačuva." };
  }
  // The rules are read fresh wherever they apply; the public cache holds none.
  const { supabase, workspaceId } = await adminWriteScope({ publicData: false });
  const { data, error } = await supabase
    .from("site_settings")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId)
    .select(BOOKING_RULES_COLUMNS)
    .maybeSingle();
  if (error) return refused("[clients] updateBookingRules", error);
  if (!data) {
    return { ok: false as const, error: "Podešavanja salona nisu pronađena." };
  }
  return {
    ok: true as const,
    rules: bookingRulesFromRow(data as unknown as Record<string, unknown>),
  };
};
