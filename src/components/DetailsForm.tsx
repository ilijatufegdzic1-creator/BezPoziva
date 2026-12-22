import { BOOKING_FIELD_LIMITS } from "@/lib/booking";

type DetailsField = "clientName" | "phone" | "email" | "note" | "website";

type DetailsFormProps = {
  clientName: string;
  phone: string;
  email: string;
  note: string;
  website: string;
  error: string;
  onChange: (field: DetailsField, value: string) => void;
  onSubmit: () => void;
  /** Demo only: fills the fields with an example nobody has to make up. */
  onFillExample?: () => void;
  /** What is being booked, so it is in sight while the fields are filled. */
  summary?: { title: string; detail: string };
};

export function DetailsForm({
  clientName,
  phone,
  email,
  note,
  website,
  error,
  onChange,
  onSubmit,
  onFillExample,
  summary,
}: DetailsFormProps) {
  return (
    <div className="flex h-full flex-col">
      {summary ? (
        <div className="mb-4 rounded-xl border border-accent-muted/30 bg-surface px-3 py-2.5 text-sm">
          <p className="font-medium [overflow-wrap:anywhere]">{summary.title}</p>
          <p className="mt-0.5 text-muted">{summary.detail}</p>
        </div>
      ) : null}
      {onFillExample ? (
        <div className="mb-4 rounded-xl border border-accent-muted/30 bg-surface p-3 text-sm">
          <p className="text-muted">
            Ovo je demo: niko Vas neće zvati i ništa se ne naplaćuje.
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
          Unesite podatke za rezervaciju.
        </p>
      )}

      <div className="grid gap-3">
        <input
          type="text"
          name="name"
          placeholder="Ime i prezime"
          aria-label="Ime i prezime"
          autoComplete="name"
          value={clientName}
          maxLength={BOOKING_FIELD_LIMITS.clientName}
          onChange={(event) => onChange("clientName", event.target.value)}
          className="rounded-xl border border-accent-muted/30 bg-background p-3"
        />
        <input
          type="tel"
          name="tel"
          placeholder="Telefon"
          aria-label="Telefon"
          autoComplete="tel"
          value={phone}
          maxLength={BOOKING_FIELD_LIMITS.phone}
          onChange={(event) => onChange("phone", event.target.value)}
          className="rounded-xl border border-accent-muted/30 bg-background p-3"
        />
        <div className="grid gap-1.5">
          <input
            type="email"
            name="email"
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
            value={email}
            maxLength={BOOKING_FIELD_LIMITS.email}
            onChange={(event) => onChange("email", event.target.value)}
            className="rounded-xl border border-accent-muted/30 bg-background p-3"
          />
          <p className="px-1 text-xs text-muted">
            Na email Vam stiže link preko kog možete da pomerite ili otkažete termin.
          </p>
        </div>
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
        className="mt-auto rounded-full bg-accent px-6 py-3 font-display font-medium text-on-accent transition hover:bg-accent-hover"
      >
        Rezerviši
      </button>
    </div>
  );
}
