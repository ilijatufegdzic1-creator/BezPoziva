"use server";

import {
  formatDayLabel,
  formatTime,
  normalizeDateKey,
  normalizePhone,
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
  adminScope,
  adminWriteScope,
} from "@/lib/admin/scope";
import {
  fetchClientLoyalty,
  readLoyaltySettings,
} from "@/lib/admin/catalog";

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
    serviceName: string;
  };
  loyalty: ClientLoyalty | null;
};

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
  const loyaltyByPhone = await fetchClientLoyalty(
    supabase,
    workspaceId,
    rows.map((row) => row.phone),
  );
  return {
    hasMore: rows.some((row) => row.has_more),
    clients: rows.map((row) => {
      const start = new Date(row.last_start);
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
          when: `${formatDayLabel(toDateKey(start)).date} ${formatTime(start)}`,
          serviceName: row.service_name?.trim() || "Usluga",
        },
        loyalty: loyaltyByPhone.get(row.phone) ?? null,
      };
    }),
  };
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
    return { ok: false as const, error: "Iznos za 1 poen mora biti veći od 0." };
  }
  const goal = input.pointsGoal;
  if (
    goal != null &&
    (!Number.isInteger(goal) || goal < 1 || goal > LOYALTY_MAX_GOAL)
  ) {
    return {
      ok: false as const,
      error: `Broj poena do nagrade mora biti od 1 do ${LOYALTY_MAX_GOAL}.`,
    };
  }
  const reward = input.reward.trim().slice(0, LOYALTY_MAX_REWARD);
  const title = input.title.trim().slice(0, LOYALTY_MAX_TITLE);
  const text = input.text.trim().slice(0, LOYALTY_MAX_TEXT);
  if (input.enabled) {
    if (rate == null) {
      return { ok: false as const, error: "Unesite iznos za 1 poen." };
    }
    if (goal == null) {
      return { ok: false as const, error: "Unesite broj poena do nagrade." };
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
  if (error) return { ok: false as const, error: error.message };
  return {
    ok: true as const,
    settings: await readLoyaltySettings(supabase, workspaceId),
  };
};

export const redeemLoyaltyReward = async (phone: string) => {
  const phoneKey = normalizePhone(phone);
  if (!phoneKey) return { ok: false as const, error: "Nepoznat klijent." };
  const { supabase, workspaceId } = await adminWriteScope({ publicData: false });
  const { data, error } = await supabase.rpc("redeem_loyalty_reward", {
    p_workspace_id: workspaceId,
    p_phone_key: phoneKey,
  });
  if (error) return { ok: false as const, error: error.message };
  if (data !== true) {
    return { ok: false as const, error: "Klijent još nema dovoljno poena." };
  }
  const loyalty = await fetchClientLoyalty(supabase, workspaceId, [phoneKey]);
  return { ok: true as const, loyalty: loyalty.get(phoneKey) ?? null };
};
