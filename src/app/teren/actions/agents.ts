"use server";

import { revalidatePath } from "next/cache";
import { todayInSalon } from "@/lib/booking";
import { isDateKey } from "@/lib/business";
import { requireFieldRole } from "@/lib/field-session";
import { ADD_FAILED, refused, REMOVE_FAILED } from "@/lib/refused";
import { createAdminClient } from "@/lib/supabase/admin";
import { isWorkspaceId } from "@/lib/tenant-host";

const fail = (error: string) => ({ ok: false as const, error });
const SESSION_EXPIRED = "Sesija je istekla. Prijavite se ponovo.";

const ownerClient = async () => {
  try {
    await requireFieldRole("owner");
  } catch {
    return null;
  }
  return createAdminClient();
};

const done = () => {
  revalidatePath("/teren", "layout");
  return { ok: true as const };
};

export const addAgent = async (name: string) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const trimmed = name.trim().slice(0, 60);
  if (!trimmed) return fail("Unesite ime agenta.");
  const { data: last, error: lastError } = await supabase
    .from("field_workers")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) return refused("[agents] addAgent", lastError, ADD_FAILED);
  const { error } = await supabase.from("field_workers").insert({
    name: trimmed,
    sort_order: Number(last?.sort_order ?? 0) + 1,
  });
  if (error) return refused("[agents] addAgent", error, ADD_FAILED);
  return done();
};

/** An inactive agent keeps their history but is no longer offered on the field page. */
export const setAgentActive = async (agentId: string, active: boolean) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const { error } = await supabase
    .from("field_workers")
    .update({ active })
    .eq("id", agentId);
  if (error) return refused("[agents] setAgentActive", error);
  return done();
};

export const addCommission = async (input: {
  agentId: string;
  workspaceId: string | null;
  amountEur: number;
  earnedOn: string;
  note: string;
}) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  if (!isWorkspaceId(input.agentId)) return fail("Izaberite agenta.");
  if (
    !Number.isFinite(input.amountEur) ||
    input.amountEur <= 0 ||
    input.amountEur >= 1_000_000
  ) {
    return fail("Iznos provizije nije ispravan.");
  }
  if (!isDateKey(input.earnedOn)) return fail("Datum nije ispravan.");
  const { error } = await supabase.from("agent_commissions").insert({
    agent_id: input.agentId,
    workspace_id:
      input.workspaceId && isWorkspaceId(input.workspaceId)
        ? input.workspaceId
        : null,
    amount_eur: input.amountEur,
    earned_on: input.earnedOn,
    note: input.note.trim().slice(0, 300),
  });
  if (error) return refused("[agents] addCommission", error, ADD_FAILED);
  return done();
};

export const setCommissionPaid = async (commissionId: string, paid: boolean) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const { error } = await supabase
    .from("agent_commissions")
    .update({ paid_on: paid ? todayInSalon() : null })
    .eq("id", commissionId);
  if (error) return refused("[agents] setCommissionPaid", error);
  return done();
};

/** Marks everything an agent is owed as paid today. */
export const payAgentInFull = async (agentId: string) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const { error } = await supabase
    .from("agent_commissions")
    .update({ paid_on: todayInSalon() })
    .eq("agent_id", agentId)
    .is("paid_on", null);
  if (error) return refused("[agents] payAgentInFull", error);
  return done();
};

export const deleteCommission = async (commissionId: string) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const { error } = await supabase
    .from("agent_commissions")
    .delete()
    .eq("id", commissionId);
  if (error) return refused("[agents] deleteCommission", error, REMOVE_FAILED);
  return done();
};
