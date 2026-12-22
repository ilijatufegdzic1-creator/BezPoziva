import type { ReactNode } from "react";
import { BOOKING_FIELD_LIMITS } from "@/lib/booking";
import type { ClientDetailsErrors } from "@/lib/client-details";

type DetailsField = "clientName" | "phone" | "email" | "note" | "website";

type DetailsFormProps = {
  clientName: string;
  phone: string;
  email: string;
  note: string;
  website: string;
  /** What the salon answered when the booking could not be sent. */
  error: string;
  fieldErrors?: ClientDetailsErrors;
  /** Set while the fields hold what was remembered from the last booking. */
  onForget?: () => void;
  onChange: (field: DetailsField, value: string) => void;
  onSubmit: () => void;
  /** Demo only: fills the fields with an example nobody has to make up. */
  onFillExample?: () => void;
  /** What is being booked, so it is in sight while the fields are filled. */
  summary?: { title: string; detail: string };
};

const fieldClass = (wrong: boolean) =>
  `w-full rounded-xl border bg-background p-3 ${
    wrong ? "border-danger" : "border-accent-muted/30"
  }`;

/** Ties a field to the message under it, for the eye and the screen reader. */
const wrongProps = (id: string, error?: string) =>
  error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {};

function Field({
  id,
  error,
  children,
}: {
  id: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="settle-in px-1 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function DetailsForm({
  clientName,
  phone,
  email,
  note,
  website,
  error,
  fieldErrors = {},
  onForget,
  onChange,
  onSubmit,
  onFillExample,
  summary,
}: DetailsFormProps) {
  return (
    <div className="flex min-h-full flex-col">
      {summary ? (
        <div className="mb-4 rounded-xl border border-accent-muted/30 bg-surface px-3 py-2.5 text-sm">
          <p className="font-medium [overflow-wrap:anywhere]">{summary.title}</p>
          <p className="mt-0.5 text-muted">{summary.detail}</p>
        </div>
      ) : null}
      {onFillExample ? (
        <div className="mb-4 rounded-xl border border-accent-muted/30 bg-surface p-3 text-sm">
          <p className="text-muted">
            Ovo je demo: niko Vas neće zvati, email ne stiže i ništa se ne naplaćuje.
          </p>
          <button
            type="button"
            onClick={onFillExample}
            className="mt-1 font-medium text-accent-text underline-offset-2 hover:underline"
          >
            Popuni primer
          </button>
        </div>
      ) : (
        <p className="mb-4 text-sm text-muted">
          {onForget ? (
            <>
              Popunili smo podatke od prošlog puta.{" "}
              <button
                type="button"
                onClick={onForget}
                className="font-medium text-accent-text underline-offset-2 hover:underline"
              >
                Obriši ih
              </button>
            </>
          ) : (
            "Unesite podatke za rezervaciju."
          )}
        </p>
      )}

      <div className="grid gap-3">
        <Field id="clientName" error={fieldErrors.clientName}>
          <input
            id="clientName"
            type="text"
            name="name"
            placeholder="Ime i prezime"
            aria-label="Ime i prezime"
            autoComplete="name"
            value={clientName}
            maxLength={BOOKING_FIELD_LIMITS.clientName}
            onChange={(event) => onChange("clientName", event.target.value)}
            className={fieldClass(Boolean(fieldErrors.clientName))}
            {...wrongProps("clientName", fieldErrors.clientName)}
          />
        </Field>
        <Field id="phone" error={fieldErrors.phone}>
          <input
            id="phone"
            type="tel"
            name="tel"
            placeholder="Telefon"
            aria-label="Telefon"
            autoComplete="tel"
            value={phone}
            maxLength={BOOKING_FIELD_LIMITS.phone}
            onChange={(event) => onChange("phone", event.target.value)}
            className={fieldClass(Boolean(fieldErrors.phone))}
            {...wrongProps("phone", fieldErrors.phone)}
          />
        </Field>
        <Field id="email" error={fieldErrors.email}>
          <input
            id="email"
            type="email"
            name="email"
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
            value={email}
            maxLength={BOOKING_FIELD_LIMITS.email}
            onChange={(event) => onChange("email", event.target.value)}
            className={fieldClass(Boolean(fieldErrors.email))}
            {...wrongProps("email", fieldErrors.email)}
          />
        </Field>
        {/* Not on a demo: nothing is sent from there. */}
        {onFillExample ? null : (
          <p className="-mt-1.5 px-1 text-xs text-muted">
            Na email Vam stiže link preko kog možete da pomerite ili otkažete
            termin.
          </p>
        )}
        <textarea
          name="note"
          placeholder="Napomena (opciono)"
          aria-label="Napomena"
          value={note}
          maxLength={BOOKING_FIELD_LIMITS.note}
          onChange={(event) => onChange("note", event.target.value)}
          className="min-h-24 resize-none rounded-xl border border-accent-muted/30 bg-background p-3"
        />
        <input
          type="text"
          name="website"
          value={website}
          onChange={(event) => onChange("website", event.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-[9999px] size-px opacity-0"
        />
      </div>

      {error ? (
        <p key={error} className="settle-in mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={onSubmit}
        className="mt-auto rounded-full bg-accent px-6 py-3 font-semibold text-on-accent transition hover:bg-accent-hover"
      >
        Rezerviši
      </button>
    </div>
  );
}
