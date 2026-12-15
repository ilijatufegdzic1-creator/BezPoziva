"use client";

import { useActionState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { sendMarketingLead, type ContactState } from "@/app/site/actions";
import { ArrowIcon } from "@/components/site/ArrowIcon";
import { CheckIcon } from "@/components/site/CheckIcon";
import { ButtonSpinner } from "@/components/BusyButton";
import { LEAD_FIELD_LIMITS, MARKETING_CONTACT } from "@/lib/marketing";

// 16px text keeps iOS from zooming the page when a field gets focus.
const fieldClass =
  "block min-h-12 w-full rounded-xl border border-muted/55 bg-background/45 px-4 py-3 text-base text-foreground outline-none transition-colors placeholder:text-muted focus:border-foreground focus:ring-2 focus:ring-foreground/20";

const labelClass = "mb-1.5 block text-base font-semibold";

export function SiteContactForm() {
  const [state, action, pending] = useActionState(
    sendMarketingLead,
    null as ContactState,
  );
  const router = useRouter();
  const pathname = usePathname();
  const sent = state?.ok === true;

  // The thank-you page is what analytics counts as a sent enquiry.
  useEffect(() => {
    if (sent) router.replace(`${pathname.replace(/\/$/, "")}/hvala`);
  }, [sent, router, pathname]);

  if (sent) {
    return (
      <p role="status" className="flex items-center gap-3 text-lg font-semibold">
        <CheckIcon className="h-7 w-7 text-accent" />
        {MARKETING_CONTACT.sent}
      </p>
    );
  }

  return (
    <form action={action} className="relative space-y-5">
      <label className="block">
        <span className={labelClass}>Ime</span>
        <input
          className={fieldClass}
          name="name"
          required
          maxLength={LEAD_FIELD_LIMITS.name}
          autoComplete="name"
        />
      </label>
      <label className="block">
        <span className={labelClass}>Naziv salona</span>
        <input
          className={fieldClass}
          name="salon"
          required
          maxLength={LEAD_FIELD_LIMITS.salon}
          autoComplete="organization"
        />
      </label>
      <label className="block">
        <span className={labelClass}>Telefon</span>
        <input
          className={fieldClass}
          name="phone"
          type="tel"
          inputMode="tel"
          required
          maxLength={LEAD_FIELD_LIMITS.phone}
          autoComplete="tel"
        />
      </label>
      <label className="block">
        <span className={labelClass}>
          Grad ili adresa <span className="font-normal text-muted">(nije obavezno)</span>
        </span>
        <input
          className={fieldClass}
          name="address"
          maxLength={LEAD_FIELD_LIMITS.address}
          autoComplete="street-address"
        />
      </label>
      <label className="block">
        <span className={labelClass}>
          Poruka <span className="font-normal text-muted">(nije obavezno)</span>
        </span>
        <textarea
          className={`${fieldClass} min-h-28`}
          name="message"
          rows={4}
          maxLength={LEAD_FIELD_LIMITS.message}
          placeholder="Na primer: frizerski salon, troje zaposlenih"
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
        <p role="alert" className="border-l-4 border-accent pl-3 text-base font-semibold">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="site-btn site-focus group flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-accent px-8 text-lg font-semibold text-on-accent transition-colors duration-200 hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? <ButtonSpinner /> : "Pošalji upit"}
        {pending ? null : <ArrowIcon />}
      </button>
    </form>
  );
}
