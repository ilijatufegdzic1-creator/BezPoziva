"use server";

import { after } from "next/server";
import { Resend } from "resend";
import {
  formatMarketingLeadTelegram,
  notifyOperatorTelegram,
} from "@/lib/notify";
import { operatorEmail } from "@/lib/operator-email";
import { reportError } from "@/lib/report-error";
import { createAdminClient } from "@/lib/supabase/admin";
import { LEAD_FIELD_LIMITS } from "@/lib/marketing";
import { consumeRateLimit, RATE_LIMITED_MESSAGE } from "@/lib/rate-limit";

export type ContactState = {
  ok: boolean;
  error?: string;
} | null;

const read = (formData: FormData, key: string) =>
  String(formData.get(key) ?? "").trim();

const singleLine = (value: string) => value.replace(/[\r\n]+/g, " ");

export const sendMarketingLead = async (
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> => {
  if (read(formData, "website")) return { ok: true };

  const name = singleLine(read(formData, "name"));
  const salon = singleLine(read(formData, "salon"));
  const address = singleLine(read(formData, "address"));
  const phone = singleLine(read(formData, "phone"));
  const message = read(formData, "message");

  if (!name || !salon || !phone) {
    return { ok: false, error: "Popunite ime, naziv salona i telefon." };
  }
  if (
    name.length > LEAD_FIELD_LIMITS.name ||
    salon.length > LEAD_FIELD_LIMITS.salon ||
    address.length > LEAD_FIELD_LIMITS.address ||
    phone.length > LEAD_FIELD_LIMITS.phone ||
    message.length > LEAD_FIELD_LIMITS.message
  ) {
    return { ok: false, error: "Neko polje je predugačko." };
  }
  if (!(await consumeRateLimit("lead", 5, 60 * 60))) {
    return { ok: false, error: RATE_LIMITED_MESSAGE };
  }

  // Saved first: once the enquiry is in the owner panel it is not lost, so a
  // failed email below is no longer a failed enquiry.
  let saved = false;
  try {
    const { error: leadError } = await createAdminClient()
      .from("leads")
      .insert({ name, salon, address, phone, message });
    if (leadError) reportError("[sendMarketingLead] save", leadError.message);
    saved = !leadError;
  } catch (error) {
    reportError("[sendMarketingLead] save", error);
  }

  const to = operatorEmail();
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  if (!apiKey || !from) {
    if (saved) return { ok: true };
    return {
      ok: false,
      error: "Poruka trenutno ne može da se pošalje. Pišite nam emailom.",
    };
  }

  const body = [
    `Ime: ${name}`,
    `Naziv salona: ${salon}`,
    ...(address ? [`Adresa: ${address}`] : []),
    `Telefon: ${phone}`,
    "",
    message || "(nema poruke)",
  ].join("\n");

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      subject: `BezPoziva upit — ${salon}`,
      text: body,
    });
    if (error) reportError("[sendMarketingLead] email", error);
    if (error && !saved) {
      return { ok: false, error: "Slanje nije uspelo. Pokušajte ponovo." };
    }

    // Marketing host only (/site/kontakt). Salon clones never call this action
    // for their own leads — booking Telegram stays gated by canonical workspace.
    after(() =>
      notifyOperatorTelegram(
        formatMarketingLeadTelegram({
          name,
          salon,
          address,
          phone,
          message,
        }),
      ),
    );

    return { ok: true };
  } catch (error) {
    reportError("[sendMarketingLead] email", error);
    if (saved) return { ok: true };
    return { ok: false, error: "Slanje nije uspelo. Pokušajte ponovo." };
  }
};
