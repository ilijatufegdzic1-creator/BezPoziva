import "server-only";

import { todayInSalon } from "@/lib/booking";
import {
  type DomainKind,
  type LeadStatus,
  type PaymentKind,
  type PaymentState,
  type SalonPlan,
  type SalonStatus,
  EXPIRING_SOON_DAYS,
  QUIET_SALON_DAYS,
  commissionTotals,
  daysUntil,
  formatDateKey,
  formatEur,
  isDateKey,
  monthlyRevenue,
  paymentState,
  paymentStateLabel,
} from "@/lib/business";
import { notifyOperatorTelegram } from "@/lib/notify";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

const text = (value: unknown) => (typeof value === "string" ? value : "");
const dateKey = (value: unknown) => {
  const key = text(value).slice(0, 10);
  return isDateKey(key) ? key : null;
};
const amount = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export type SalonHost = { host: string; isPrimary: boolean };

export type Salon = {
  id: string;
  name: string;
  slug: string;
  status: SalonStatus;
  plan: SalonPlan | null;
  priceEur: number;
  paidUntil: string | null;
  paymentState: PaymentState;
  paymentLabel: string;
  monthlyRevenueEur: number;
  agentId: string | null;
  agentName: string;
  sourceVisitId: string | null;
  sourceLeadId: string | null;
  domainKind: DomainKind;
  domainRenewsOn: string | null;
  contactName: string;
  contactPhone: string;
  notes: string;
  createdAt: string;
  hosts: SalonHost[];
  /** Address to hand to the salon: its own domain if it has one. */
  siteHost: string;
  telegramChats: number;
  telegramLinkCode: string;
  hasPassword: boolean;
  bookings7d: number;
  bookings30d: number;
  lastBookingAt: string | null;
  visits30d: number;
};

const ACCOUNT_COLUMNS =
  "workspace_id, slug, status, password_hash, telegram_chat_ids, telegram_link_code, plan, price_eur, paid_until, agent_id, source_visit_id, source_lead_id, domain_kind, domain_renews_on, contact_name, contact_phone, notes, created_at";

type AccountRow = Record<string, unknown>;

const pickSiteHost = (hosts: SalonHost[]) =>
  // A domain of the salon's own beats our subdomain.
  hosts.find((item) => !item.isPrimary)?.host ??
  hosts.find((item) => item.isPrimary)?.host ??
  hosts[0]?.host ??
  "";

const loadSalons = async (admin: Admin, onlyId?: string): Promise<Salon[]> => {
  let accountsQuery = admin.from("salon_accounts").select(ACCOUNT_COLUMNS);
  if (onlyId) accountsQuery = accountsQuery.eq("workspace_id", onlyId);
  const { data: accountRows, error } = await accountsQuery.order("created_at", {
    ascending: false,
  });
  if (error) throw new Error(error.message);
  const accounts = (accountRows ?? []) as AccountRow[];
  if (accounts.length === 0) return [];
  const ids = accounts.map((row) => row.workspace_id as string);

  const [settings, hosts, workers, activity] = await Promise.all([
    admin
      .from("site_settings")
      .select("workspace_id, salon_name")
      .in("workspace_id", ids),
    admin
      .from("workspace_hosts")
      .select("host, workspace_id, is_primary, created_at")
      .in("workspace_id", ids)
      .order("created_at"),
    admin.from("field_workers").select("id, name"),
    admin.rpc("client_salon_activity"),
  ]);
  if (settings.error) throw new Error(settings.error.message);
  if (hosts.error) throw new Error(hosts.error.message);
  if (workers.error) throw new Error(workers.error.message);
  if (activity.error) throw new Error(activity.error.message);

  const names = new Map(
    (settings.data ?? []).map((row) => [
      row.workspace_id as string,
      text(row.salon_name).trim(),
    ]),
  );
  const agentNames = new Map(
    (workers.data ?? []).map((row) => [row.id as string, text(row.name)]),
  );
  const hostsBySalon = new Map<string, SalonHost[]>();
  for (const row of hosts.data ?? []) {
    const list = hostsBySalon.get(row.workspace_id as string) ?? [];
    list.push({ host: text(row.host), isPrimary: row.is_primary === true });
    hostsBySalon.set(row.workspace_id as string, list);
  }
  const activityBySalon = new Map(
    ((activity.data ?? []) as Array<Record<string, unknown>>).map((row) => [
      row.workspace_id as string,
      row,
    ]),
  );

  const today = todayInSalon();
  return accounts.map((row) => {
    const id = row.workspace_id as string;
    const plan =
      row.plan === "monthly" || row.plan === "yearly" ? row.plan : null;
    const priceEur = amount(row.price_eur);
    const paidUntil = dateKey(row.paid_until);
    const salonHosts = hostsBySalon.get(id) ?? [];
    const stats = activityBySalon.get(id);
    const agentId = (row.agent_id as string | null) ?? null;
    return {
      id,
      name: names.get(id) || text(row.slug),
      slug: text(row.slug),
      status:
        row.status === "paused" || row.status === "ended"
          ? row.status
          : "active",
      plan,
      priceEur,
      paidUntil,
      paymentState: paymentState(paidUntil, today),
      paymentLabel: paymentStateLabel(paidUntil, today),
      monthlyRevenueEur: monthlyRevenue(plan, priceEur),
      agentId,
      agentName: agentId ? (agentNames.get(agentId) ?? "") : "",
      sourceVisitId: (row.source_visit_id as string | null) ?? null,
      sourceLeadId: (row.source_lead_id as string | null) ?? null,
      domainKind:
        row.domain_kind === "own" || row.domain_kind === "via_us"
          ? row.domain_kind
          : "ours",
      domainRenewsOn: dateKey(row.domain_renews_on),
      contactName: text(row.contact_name),
      contactPhone: text(row.contact_phone),
      notes: text(row.notes),
      createdAt: text(row.created_at),
      hosts: salonHosts,
      siteHost: pickSiteHost(salonHosts),
      telegramChats: Array.isArray(row.telegram_chat_ids)
        ? row.telegram_chat_ids.length
        : 0,
      telegramLinkCode: text(row.telegram_link_code),
      hasPassword: Boolean(text(row.password_hash)),
      bookings7d: amount(stats?.bookings_7d),
      bookings30d: amount(stats?.bookings_30d),
      lastBookingAt: text(stats?.last_booking_at) || null,
      visits30d: amount(stats?.visits_30d),
    } satisfies Salon;
  });
};

export const listSalons = () => loadSalons(createAdminClient());

export const getSalon = async (id: string) =>
  (await loadSalons(createAdminClient(), id))[0] ?? null;

// Payments -----------------------------------------------------------------------

export type SalonPayment = {
  id: string;
  kind: PaymentKind;
  amountEur: number;
  paidOn: string;
  coversUntil: string | null;
  note: string;
};

export const listSalonPayments = async (
  workspaceId: string,
): Promise<SalonPayment[]> => {
  const { data, error } = await createAdminClient()
    .from("salon_payments")
    .select("id, kind, amount_eur, paid_on, covers_until, note")
    .eq("workspace_id", workspaceId)
    .order("paid_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    kind:
      row.kind === "setup" || row.kind === "domain" || row.kind === "other"
        ? row.kind
        : "subscription",
    amountEur: amount(row.amount_eur),
    paidOn: dateKey(row.paid_on) ?? "",
    coversUntil: dateKey(row.covers_until),
    note: text(row.note),
  }));
};

// Agents and commissions -----------------------------------------------------------

export type Commission = {
  id: string;
  agentId: string;
  agentName: string;
  workspaceId: string | null;
  salonName: string;
  amountEur: number;
  earnedOn: string;
  paidOn: string | null;
  note: string;
};

const loadCommissions = async (
  admin: Admin,
  filter: { agentId?: string; workspaceId?: string } = {},
): Promise<Commission[]> => {
  let query = admin
    .from("agent_commissions")
    .select("id, agent_id, workspace_id, amount_eur, earned_on, paid_on, note")
    .order("earned_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (filter.agentId) query = query.eq("agent_id", filter.agentId);
  if (filter.workspaceId) query = query.eq("workspace_id", filter.workspaceId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  if (rows.length === 0) return [];

  const salonIds = [
    ...new Set(
      rows
        .map((row) => row.workspace_id as string | null)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const [workers, settings] = await Promise.all([
    admin.from("field_workers").select("id, name"),
    salonIds.length
      ? admin
          .from("site_settings")
          .select("workspace_id, salon_name")
          .in("workspace_id", salonIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (workers.error) throw new Error(workers.error.message);
  if (settings.error) throw new Error(settings.error.message);
  const agentNames = new Map(
    (workers.data ?? []).map((row) => [row.id as string, text(row.name)]),
  );
  const salonNames = new Map(
    (settings.data ?? []).map((row) => [
      row.workspace_id as string,
      text(row.salon_name).trim(),
    ]),
  );

  return rows.map((row) => {
    const workspaceId = (row.workspace_id as string | null) ?? null;
    return {
      id: row.id as string,
      agentId: row.agent_id as string,
      agentName: agentNames.get(row.agent_id as string) ?? "",
      workspaceId,
      salonName: workspaceId ? (salonNames.get(workspaceId) ?? "") : "",
      amountEur: amount(row.amount_eur),
      earnedOn: dateKey(row.earned_on) ?? "",
      paidOn: dateKey(row.paid_on),
      note: text(row.note),
    };
  });
};

export const listCommissions = (filter?: {
  agentId?: string;
  workspaceId?: string;
}) => loadCommissions(createAdminClient(), filter);

export type Agent = {
  id: string;
  name: string;
  active: boolean;
  visits: number;
  purchasedVisits: number;
  salons: number;
  activeSalons: number;
  earnedEur: number;
  paidEur: number;
  owedEur: number;
};

export const listAgents = async (): Promise<Agent[]> => {
  const admin = createAdminClient();
  const [workers, visits, accounts, commissions] = await Promise.all([
    admin
      .from("field_workers")
      .select("id, name, active, sort_order")
      .order("sort_order"),
    admin.from("field_visits").select("worker_id, purchased"),
    admin.from("salon_accounts").select("agent_id, status"),
    loadCommissions(admin),
  ]);
  if (workers.error) throw new Error(workers.error.message);
  if (visits.error) throw new Error(visits.error.message);
  if (accounts.error) throw new Error(accounts.error.message);

  return (workers.data ?? []).map((worker) => {
    const id = worker.id as string;
    const ownVisits = (visits.data ?? []).filter((row) => row.worker_id === id);
    const ownSalons = (accounts.data ?? []).filter((row) => row.agent_id === id);
    const totals = commissionTotals(
      commissions.filter((row) => row.agentId === id),
    );
    return {
      id,
      name: text(worker.name),
      active: worker.active !== false,
      visits: ownVisits.length,
      purchasedVisits: ownVisits.filter((row) => row.purchased === true).length,
      salons: ownSalons.length,
      activeSalons: ownSalons.filter((row) => row.status === "active").length,
      earnedEur: totals.earned,
      paidEur: totals.paid,
      owedEur: totals.owed,
    };
  });
};

// Leads ---------------------------------------------------------------------------

export type Lead = {
  id: string;
  name: string;
  salon: string;
  address: string;
  phone: string;
  message: string;
  status: LeadStatus;
  workspaceId: string | null;
  notes: string;
  createdAt: string;
};

export const listLeads = async (): Promise<Lead[]> => {
  const { data, error } = await createAdminClient()
    .from("leads")
    .select(
      "id, name, salon, address, phone, message, status, workspace_id, notes, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    name: text(row.name),
    salon: text(row.salon),
    address: text(row.address),
    phone: text(row.phone),
    message: text(row.message),
    status:
      row.status === "contacted" || row.status === "won" || row.status === "lost"
        ? row.status
        : "new",
    workspaceId: (row.workspace_id as string | null) ?? null,
    notes: text(row.notes),
    createdAt: text(row.created_at),
  }));
};

/** For the badge in the panel's navigation. Never throws. */
export const countNewLeads = async () => {
  try {
    const { count, error } = await createAdminClient()
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("status", "new");
    if (error) throw new Error(error.message);
    return count ?? 0;
  } catch (error) {
    reportError("[teren] new leads", error);
    return 0;
  }
};

// Overview --------------------------------------------------------------------------

export type AttentionItem = {
  kind:
    | "overdue"
    | "expiring"
    | "no_site"
    | "lead"
    | "no_telegram"
    | "quiet"
    | "domain";
  title: string;
  detail: string;
  href: string;
};

export const getBusinessOverview = async () => {
  const admin = createAdminClient();
  const [salons, leadRows, commissions, purchasedVisits] = await Promise.all([
    loadSalons(admin),
    admin
      .from("leads")
      .select("id, salon, name, created_at")
      .eq("status", "new")
      .order("created_at", { ascending: false }),
    loadCommissions(admin),
    admin
      .from("field_visits")
      .select("id, salon_name, worker_id, created_at")
      .eq("purchased", true)
      .order("created_at", { ascending: false }),
  ]);
  if (leadRows.error) throw new Error(leadRows.error.message);
  if (purchasedVisits.error) throw new Error(purchasedVisits.error.message);

  const today = todayInSalon();
  const live = salons.filter((salon) => salon.status !== "ended");
  const active = salons.filter((salon) => salon.status === "active");
  const overdue = live.filter((salon) => salon.paymentState === "overdue");
  const expiring = live.filter((salon) => salon.paymentState === "soon");
  const linkedVisits = new Set(
    salons.map((salon) => salon.sourceVisitId).filter(Boolean),
  );
  const waitingForSite = (purchasedVisits.data ?? []).filter(
    (visit) => !linkedVisits.has(visit.id as string),
  );
  const quietSince = new Date(
    Date.now() - QUIET_SALON_DAYS * 86_400_000,
  ).toISOString();

  const attention: AttentionItem[] = [
    ...overdue.map((salon) => ({
      kind: "overdue" as const,
      title: salon.name,
      detail: `Uplata: ${salon.paymentLabel.toLowerCase()} (${formatDateKey(salon.paidUntil)})`,
      href: `/teren/saloni/${salon.id}`,
    })),
    ...expiring.map((salon) => ({
      kind: "expiring" as const,
      title: salon.name,
      detail: `Uplata: ${salon.paymentLabel.toLowerCase()} (${formatDateKey(salon.paidUntil)})`,
      href: `/teren/saloni/${salon.id}`,
    })),
    ...waitingForSite.map((visit) => ({
      kind: "no_site" as const,
      title: text(visit.salon_name),
      detail: "Kupili su, a sajt još nije napravljen",
      href: `/teren/saloni/novi?obilazak=${visit.id as string}`,
    })),
    ...(leadRows.data ?? []).map((lead) => ({
      kind: "lead" as const,
      title: text(lead.salon),
      detail: `Novi upit: ${text(lead.name)}`,
      href: "/teren/upiti",
    })),
    ...active
      .filter((salon) => salon.telegramChats === 0)
      .map((salon) => ({
        kind: "no_telegram" as const,
        title: salon.name,
        detail: "Telegram nije povezan, vlasnik ne dobija obaveštenja",
        href: `/teren/saloni/${salon.id}`,
      })),
    ...active
      .filter(
        (salon) =>
          salon.createdAt < quietSince &&
          (!salon.lastBookingAt || salon.lastBookingAt < quietSince),
      )
      .map((salon) => ({
        kind: "quiet" as const,
        title: salon.name,
        detail: `Nema rezervacija ${QUIET_SALON_DAYS} dana`,
        href: `/teren/saloni/${salon.id}`,
      })),
    ...live
      .filter(
        (salon) =>
          salon.domainKind === "via_us" &&
          salon.domainRenewsOn !== null &&
          daysUntil(salon.domainRenewsOn, today) <= 30,
      )
      .map((salon) => ({
        kind: "domain" as const,
        title: salon.name,
        detail: `Domen se obnavlja ${formatDateKey(salon.domainRenewsOn)}`,
        href: `/teren/saloni/${salon.id}`,
      })),
  ];

  return {
    activeSalons: active.length,
    pausedSalons: salons.filter((salon) => salon.status === "paused").length,
    monthlyRevenueEur: active.reduce(
      (sum, salon) => sum + salon.monthlyRevenueEur,
      0,
    ),
    expiringSoon: expiring.length,
    overdue: overdue.length,
    newLeads: (leadRows.data ?? []).length,
    owedToAgentsEur: commissionTotals(commissions).owed,
    attention,
  };
};

export type BusinessOverview = Awaited<ReturnType<typeof getBusinessOverview>>;

/**
 * Evening note to us: whose subscription runs out within a week and who is
 * already late. Says nothing when there is nothing to chase.
 */
export const sendSubscriptionDigest = async () => {
  const salons = (await loadSalons(createAdminClient())).filter(
    (salon) =>
      salon.status !== "ended" &&
      (salon.paymentState === "overdue" || salon.paymentState === "soon"),
  );
  if (salons.length === 0) return false;

  const escape = (value: string) =>
    value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const line = (salon: Salon) =>
    `${escape(salon.name)}: ${escape(salon.paymentLabel.toLowerCase())}${
      salon.plan ? `, ${escape(formatEur(salon.priceEur))}` : ""
    }`;
  const overdue = salons.filter((salon) => salon.paymentState === "overdue");
  const soon = salons.filter((salon) => salon.paymentState === "soon");
  const rows = ["<b>BezPoziva — pretplate</b>"];
  if (overdue.length) rows.push("", "<b>Kasne</b>", ...overdue.map(line));
  if (soon.length) {
    rows.push(
      "",
      `<b>Ističe u narednih ${EXPIRING_SOON_DAYS} dana</b>`,
      ...soon.map(line),
    );
  }
  return notifyOperatorTelegram(rows.join("\n"));
};
