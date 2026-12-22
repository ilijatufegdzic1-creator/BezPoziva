"use server";

import { revalidatePath } from "next/cache";
import type { LeadStatus } from "@/lib/business";
import { requireFieldRole } from "@/lib/field-session";
import { refused } from "@/lib/refused";
import { createAdminClient } from "@/lib/supabase/admin";

const fail = (error: string) => ({ ok: false as const, error });
const SESSION_EXPIRED = "Sesija je istekla. Prijavite se ponovo.";

const STATUSES: readonly LeadStatus[] = ["new", "contacted", "won", "lost"];

export const updateLead = async (
  leadId: string,
  input: { status: LeadStatus; notes: string },
) => {
  try {
    await requireFieldRole("owner");
  } catch {
    return fail(SESSION_EXPIRED);
  }
  if (!STATUSES.includes(input.status)) return fail("Nepoznat status.");
  const { error } = await createAdminClient()
    .from("leads")
    .update({ status: input.status, notes: input.notes.trim().slice(0, 2000) })
    .eq("id", leadId);
  if (error) return refused("[leads] updateLead", error);
  revalidatePath("/teren", "layout");
  return { ok: true as const };
};
