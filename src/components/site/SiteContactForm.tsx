"use client";

import { useActionState } from "react";
import { sendMarketingLead, type ContactState } from "@/app/site/actions";
import { ArrowIcon } from "@/components/site/ArrowIcon";
import { ButtonSpinner } from "@/components/BusyButton";
import { LEAD_FIELD_LIMITS } from "@/lib/marketing";

const fieldClass =
  "w-full rounded-xl border border-muted bg-white/70 px-3 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted focus:border-accent";

export function SiteContactForm() {
  const [state, action, pending] = useActionState(
    sendMarketingLead,
    null as ContactState,
  );

  if (state?.ok) {
    return (
      <p className="rounded-2xl border border-muted/50 bg-white/70 px-4 py-6 text-sm text-foreground">
        Stiglo je. Javimo se uskoro.
      </p>
    );
  }

  return (
    <form action={action} className="relative space-y-3">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-foreground">Ime</span>
        <input
          className={fieldClass}
          name="name"
          required
          maxLength={LEAD_FIELD_LIMITS.name}
          autoComplete="name"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-foreground">Naziv salona/lokala</span>
        <input
          className={fieldClass}
          name="salon"
          required
          maxLength={LEAD_FIELD_LIMITS.salon}
          autoComplete="organization"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-foreground">Adresa</span>
        <input
          className={fieldClass}
          name="address"
          required
          maxLength={LEAD_FIELD_LIMITS.address}
          autoComplete="street-address"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-foreground">Telefon</span>
        <input
          className={fieldClass}
          name="phone"
          type="tel"
          required
          maxLength={LEAD_FIELD_LIMITS.phone}
          autoComplete="tel"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-foreground">Poruka</span>
        <textarea
          className={`${fieldClass} min-h-28`}
          name="message"
          rows={4}
          maxLength={LEAD_FIELD_LIMITS.message}
          defaultValue="Želim ovakav sajt :)"
        />
      </label>
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] size-px opacity-0"
      />
      {state?.error ? (
        <p className="text-sm text-red-800">{state.error}</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="site-btn group flex w-full items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? <ButtonSpinner /> : "Pošalji"}
        {pending ? null : <ArrowIcon />}
      </button>
    </form>
  );
}
