"use server";

import { revalidatePath, updateTag } from "next/cache";
import { DEFAULT_APPEARANCE_PRESET } from "@/lib/appearance-presets";
import { todayInSalon } from "@/lib/booking";
import {
  type DomainKind,
  type PaymentKind,
  type SalonPlan,
  type SalonStart,
  type SalonStatus,
  TRIAL_DAYS,
  TRIAL_NOTE,
  addDays,
  isDateKey,
  nextPaidUntil,
} from "@/lib/business";
import { ADD_FAILED, refused, REMOVE_FAILED } from "@/lib/refused";
import { reportError } from "@/lib/report-error";
import { telegramConnectUrl } from "@/lib/telegram-bot";
import { requireFieldRole } from "@/lib/field-session";
import {
  generateLinkCode,
  generatePassword,
  hashPassword,
} from "@/lib/password";
import { workspaceCacheTag } from "@/lib/public-cache";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  BEAUTY_CANONICAL_WORKSPACE_ID,
  HAIR_CANONICAL_WORKSPACE_ID,
  workspaceHostsTag,
} from "@/lib/tenant";
import {
  isValidSlug,
  isWorkspaceId,
  parseCustomDomain,
  SALON_BASE_DOMAIN,
  slugHost,
} from "@/lib/tenant-host";
import { copyClonedAssets } from "@/lib/workspace";

type Failure = { ok: false; error: string };
const fail = (error: string): Failure => ({ ok: false, error });

const SESSION_EXPIRED = "Sesija je istekla. Prijavite se ponovo.";

const ownerClient = async () => {
  try {
    await requireFieldRole("owner");
  } catch {
    return null;
  }
  return createAdminClient();
};

const clean = (value: string, max: number) => value.trim().slice(0, max);

const validAmount = (value: number) =>
  Number.isFinite(value) && value >= 0 && value < 1_000_000;

/** Host and status are cached per host; changing either must show at once. */
const refreshSalon = (workspaceId: string) => {
  updateTag(workspaceHostsTag());
  updateTag(workspaceCacheTag(workspaceId));
  revalidatePath("/teren", "layout");
};

export type SalonTemplate = "hair" | "beauty" | "blank";

export type CreateSalonInput = {
  name: string;
  slug: string;
  template: SalonTemplate;
  plan: SalonPlan;
  priceEur: number;
  /**
   * trial: a 0 € row marks TRIAL_DAYS free from today. paid: the first
   * subscription payment, paid period from today. later: nothing yet.
   */
  start: SalonStart;
  agentId: string | null;
  commissionEur: number | null;
  contactName: string;
  contactPhone: string;
  domainKind: DomainKind;
  sourceVisitId: string | null;
  sourceLeadId: string | null;
};

export type CreatedSalon = {
  ok: true;
  id: string;
  name: string;
  siteUrl: string;
  adminUrl: string;
  /** Shown once; only its hash is stored. */
  password: string;
  telegramUrl: string;
};

export const createSalon = async (
  input: CreateSalonInput,
): Promise<CreatedSalon | Failure> => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);

  const name = clean(input.name, 80);
  const slug = input.slug.trim().toLowerCase();
  if (!name) return fail("Unesite ime salona.");
  if (!isValidSlug(slug)) {
    return fail(
      "Adresa može da ima mala slova, cifre i crtice, bez razmaka, i ne sme biti rezervisana reč.",
    );
  }
  if (input.plan !== "monthly" && input.plan !== "yearly") {
    return fail("Izaberite plan.");
  }
  if (!validAmount(input.priceEur)) return fail("Cena nije ispravna.");
  const today = todayInSalon();
  const paidUntil =
    input.start === "paid"
      ? nextPaidUntil(input.plan, null, today)
      : input.start === "trial"
        ? addDays(today, TRIAL_DAYS)
        : null;
  const agentId =
    input.agentId && isWorkspaceId(input.agentId) ? input.agentId : null;
  const commission =
    agentId && input.commissionEur !== null ? input.commissionEur : null;
  if (commission !== null && (!validAmount(commission) || commission === 0)) {
    return fail("Provizija nije ispravna.");
  }

  const source =
    input.template === "beauty"
      ? BEAUTY_CANONICAL_WORKSPACE_ID
      : HAIR_CANONICAL_WORKSPACE_ID;
  const password = generatePassword();
  const linkCode = generateLinkCode();

  const { data: created, error } = await supabase.rpc("create_client_workspace", {
    p_src: source,
    p_name: name,
    p_slug: slug,
    p_host: slugHost(slug),
    p_with_catalog: input.template !== "blank",
    p_password_hash: await hashPassword(password),
    p_link_code: linkCode,
  });
  if (error || typeof created !== "string" || !isWorkspaceId(created)) {
    if (error?.code === "23505") {
      return fail(`Adresa ${slugHost(slug)} je već zauzeta.`);
    }
    reportError("[createSalon]", error);
    return fail(error?.message ?? "Salon nije napravljen.");
  }
  const id = created;

  if (input.template === "blank") {
    // A blank salon starts with the default look, not the hair demo's. With
    // no photo of its own it shows the one that belongs to these colours.
    const { error: lookError } = await supabase
      .from("site_settings")
      .update({
        background: DEFAULT_APPEARANCE_PRESET.background,
        accent: DEFAULT_APPEARANCE_PRESET.accent,
        heading_font: DEFAULT_APPEARANCE_PRESET.headingFont,
        body_font: DEFAULT_APPEARANCE_PRESET.bodyFont,
        hero_path: null,
      })
      .eq("workspace_id", id);
    // The salon exists either way; it then keeps the template's look.
    if (lookError) reportError("[createSalon] default look", lookError);
  }

  try {
    // The template's hero photo, under the new salon's own folder.
    await copyClonedAssets(id, source);
  } catch (error) {
    reportError("[createSalon] photos", error);
    // A missing photo must not undo a salon; the owner uploads their own.
  }

  const sourceVisitId =
    input.sourceVisitId && isWorkspaceId(input.sourceVisitId)
      ? input.sourceVisitId
      : null;
  const sourceLeadId =
    input.sourceLeadId && isWorkspaceId(input.sourceLeadId)
      ? input.sourceLeadId
      : null;
  const { error: accountError } = await supabase
    .from("salon_accounts")
    .update({
      plan: input.plan,
      price_eur: input.priceEur,
      paid_until: paidUntil,
      agent_id: agentId,
      source_visit_id: sourceVisitId,
      source_lead_id: sourceLeadId,
      domain_kind: input.domainKind,
      contact_name: clean(input.contactName, 80),
      contact_phone: clean(input.contactPhone, 30),
    })
    .eq("workspace_id", id);
  // The salon exists and works; anything below can be fixed on its card.
  if (accountError) reportError("[createSalon] account", accountError);

  if (paidUntil) {
    const { error: paymentError } = await supabase
      .from("salon_payments")
      .insert({
        workspace_id: id,
        kind: "subscription",
        amount_eur: input.start === "trial" ? 0 : input.priceEur,
        paid_on: today,
        covers_until: paidUntil,
        note: input.start === "trial" ? TRIAL_NOTE : "Prva uplata",
      });
    if (paymentError) reportError("[createSalon] payment", paymentError);
  }

  if (agentId && commission !== null) {
    const { error: commissionError } = await supabase
      .from("agent_commissions")
      .insert({
        agent_id: agentId,
        workspace_id: id,
        amount_eur: commission,
        note: "Novi salon",
      });
    if (commissionError) reportError("[createSalon] commission", commissionError);
  }
  if (sourceLeadId) {
    await supabase
      .from("leads")
      .update({ status: "won", workspace_id: id })
      .eq("id", sourceLeadId);
  }

  refreshSalon(id);
  const siteUrl = `https://${slugHost(slug)}`;
  return {
    ok: true,
    id,
    name,
    siteUrl,
    adminUrl: `${siteUrl}/admin`,
    password,
    telegramUrl: await telegramConnectUrl(linkCode),
  };
};

export const updateSalonAccount = async (
  workspaceId: string,
  input: {
    plan: SalonPlan | null;
    priceEur: number;
    paidUntil: string | null;
    agentId: string | null;
    domainKind: DomainKind;
    domainRenewsOn: string | null;
    contactName: string;
    contactPhone: string;
    notes: string;
  },
) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  if (!validAmount(input.priceEur)) return fail("Cena nije ispravna.");
  if (input.paidUntil !== null && !isDateKey(input.paidUntil)) {
    return fail("Datum „plaćeno do” nije ispravan.");
  }
  if (input.domainRenewsOn !== null && !isDateKey(input.domainRenewsOn)) {
    return fail("Datum obnove domena nije ispravan.");
  }
  const { error } = await supabase
    .from("salon_accounts")
    .update({
      plan: input.plan,
      price_eur: input.priceEur,
      paid_until: input.paidUntil,
      agent_id:
        input.agentId && isWorkspaceId(input.agentId) ? input.agentId : null,
      domain_kind: input.domainKind,
      domain_renews_on:
        input.domainKind === "via_us" ? input.domainRenewsOn : null,
      contact_name: clean(input.contactName, 80),
      contact_phone: clean(input.contactPhone, 30),
      notes: clean(input.notes, 4000),
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);
  if (error) return refused("[salons] updateSalonAccount", error);
  refreshSalon(workspaceId);
  return { ok: true as const };
};

export const setSalonStatus = async (
  workspaceId: string,
  status: SalonStatus,
) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  if (status !== "active" && status !== "paused" && status !== "ended") {
    return fail("Nepoznat status.");
  }
  const { error } = await supabase
    .from("salon_accounts")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("workspace_id", workspaceId);
  if (error) return refused("[salons] setSalonStatus", error);
  refreshSalon(workspaceId);
  return { ok: true as const };
};

/** New admin password for the salon. Returned once; only the hash is kept. */
export const resetSalonPassword = async (workspaceId: string) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const password = generatePassword();
  const { error } = await supabase
    .from("salon_accounts")
    .update({
      password_hash: await hashPassword(password),
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);
  if (error) return refused("[salons] resetSalonPassword", error);
  return { ok: true as const, password };
};

/** Forgets every connected phone and issues a new connect link. */
export const resetSalonTelegram = async (workspaceId: string) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const linkCode = generateLinkCode();
  const { error } = await supabase
    .from("salon_accounts")
    .update({
      telegram_chat_ids: [],
      telegram_link_code: linkCode,
      updated_at: new Date().toISOString(),
    })
    .eq("workspace_id", workspaceId);
  if (error) return refused("[salons] resetSalonTelegram", error);
  revalidatePath("/teren", "layout");
  return {
    ok: true as const,
    telegramUrl: await telegramConnectUrl(linkCode),
  };
};

// Hosts -----------------------------------------------------------------------------

/**
 * Records a salon's own domain. The domain still has to be added to the
 * Vercel project and pointed at it in DNS before it opens the salon.
 */
export const addSalonHost = async (workspaceId: string, domain: string) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const host = parseCustomDomain(domain);
  if (!host) return fail("Unesite domen, na primer mojsalon.rs.");
  if (host === SALON_BASE_DOMAIN || host.endsWith(`.${SALON_BASE_DOMAIN}`)) {
    return fail(
      `Adresu pod ${SALON_BASE_DOMAIN} salon dobija sam; ovde se unosi njegov domen.`,
    );
  }
  const { error } = await supabase
    .from("workspace_hosts")
    .insert({ host, workspace_id: workspaceId, is_primary: false });
  if (error) {
    return error.code === "23505"
      ? fail("Taj domen je već vezan za neki salon.")
      : refused("[salons] addSalonHost", error, ADD_FAILED);
  }
  refreshSalon(workspaceId);
  return { ok: true as const, host };
};

export const removeSalonHost = async (workspaceId: string, host: string) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const { data, error } = await supabase
    .from("workspace_hosts")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("host", host)
    // The address under our own domain always stays as the fallback.
    .eq("is_primary", false)
    .select("host");
  if (error) return refused("[salons] removeSalonHost", error, REMOVE_FAILED);
  if (!data?.length) return fail("Ta adresa ne može da se ukloni.");
  refreshSalon(workspaceId);
  return { ok: true as const };
};

// Payments ----------------------------------------------------------------------------

export const recordSalonPayment = async (
  workspaceId: string,
  input: {
    kind: PaymentKind;
    amountEur: number;
    paidOn: string;
    /** For a subscription payment: the new "paid until". */
    coversUntil: string | null;
    note: string;
  },
) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  if (!validAmount(input.amountEur)) return fail("Iznos nije ispravan.");
  if (!isDateKey(input.paidOn)) return fail("Datum uplate nije ispravan.");
  if (input.paidOn > todayInSalon()) {
    return fail("Datum uplate ne može biti u budućnosti.");
  }
  const isSubscription = input.kind === "subscription";
  if (isSubscription && !isDateKey(input.coversUntil)) {
    return fail("Unesite do kog datuma uplata važi.");
  }
  const coversUntil = isSubscription ? input.coversUntil : null;

  const { error } = await supabase.from("salon_payments").insert({
    workspace_id: workspaceId,
    kind: input.kind,
    amount_eur: input.amountEur,
    paid_on: input.paidOn,
    covers_until: coversUntil,
    note: clean(input.note, 300),
  });
  if (error) return refused("[salons] recordSalonPayment", error);

  if (coversUntil) {
    const { error: accountError } = await supabase
      .from("salon_accounts")
      .update({ paid_until: coversUntil, updated_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId);
    if (accountError) return refused("[salons] recordSalonPayment", accountError);
  }
  revalidatePath("/teren", "layout");
  return { ok: true as const };
};

/** Removes a mistyped payment. "Paid until" is left for the owner to correct. */
export const deleteSalonPayment = async (
  workspaceId: string,
  paymentId: string,
) => {
  const supabase = await ownerClient();
  if (!supabase) return fail(SESSION_EXPIRED);
  const { error } = await supabase
    .from("salon_payments")
    .delete()
    .eq("id", paymentId)
    .eq("workspace_id", workspaceId);
  if (error) return refused("[salons] deleteSalonPayment", error, REMOVE_FAILED);
  revalidatePath("/teren", "layout");
  return { ok: true as const };
};
