"use client";

import Link from "next/link";
import { useState } from "react";
import {
  type CreatedSalon,
  type SalonTemplate,
  createSalon,
} from "@/app/teren/actions/salons";
import { ButtonSpinner } from "@/components/BusyButton";
import { CopyButton, handoverMessage } from "@/components/teren/CopyButton";
import {
  ErrorNote,
  Field,
  Panel,
  ghostButtonClass,
  inputClass,
  linkClass,
  primaryButtonClass,
} from "@/components/teren/ui";
import { useAction } from "@/components/teren/use-action";
import {
  DEFAULT_PRICE_EUR,
  DOMAIN_KIND_LABEL,
  PLAN_LABEL,
  TRIAL_DAYS,
  type DomainKind,
  type SalonPlan,
  type SalonStart,
  parseEur,
} from "@/lib/business";
import { isValidSlug, slugHost, slugify } from "@/lib/tenant-host";

export type NewSalonPrefill = {
  name: string;
  agentId: string;
  plan: SalonPlan | null;
  contactName: string;
  contactPhone: string;
  sourceVisitId: string | null;
  sourceLeadId: string | null;
  /** Shown above the form: where this salon came from. */
  sourceLabel: string;
};

const STARTS: { id: SalonStart; title: string; body: string }[] = [
  {
    id: "trial",
    title: `Probni period ${TRIAL_DAYS} dana`,
    body: `Besplatno ${TRIAL_DAYS} dana od danas, bez uplate. Pred kraj se salon pojavi u pregledu i u večernjoj poruci.`,
  },
  {
    id: "paid",
    title: "Prva uplata je stigla",
    body: "Upisuje uplatu sa današnjim datumom i računa „plaćeno do” od danas.",
  },
  {
    id: "later",
    title: "Uneću kasnije",
    body: "Uplatu ili period unosite na kartici salona.",
  },
];

const TEMPLATES: { id: SalonTemplate; title: string; body: string }[] = [
  {
    id: "hair",
    title: "Frizerski",
    body: "Izgled, usluge i zaposleni iz frizerskog demoa, za izmenu.",
  },
  {
    id: "beauty",
    title: "Kozmetički",
    body: "Izgled, usluge i zaposleni iz kozmetičkog demoa, za izmenu.",
  },
  {
    id: "blank",
    title: "Prazan",
    body: "Samo izgled i radno vreme. Usluge i zaposlene unosite od nule.",
  },
];

const choiceClass = (active: boolean) =>
  `rounded-2xl border p-3 text-left transition ${
    active
      ? "border-accent bg-accent/10"
      : "border-foreground/15 bg-white/60 hover:border-accent"
  }`;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          {label}
        </p>
        <p className="break-all font-medium">{value}</p>
      </div>
      <CopyButton text={value} />
    </div>
  );
}

function Created({ salon }: { salon: CreatedSalon }) {
  const message = handoverMessage(salon);
  return (
    <div className="grid gap-5">
      <Panel title={`${salon.name} je napravljen`}>
        <p className="text-sm text-muted">
          Sajt je već na adresi ispod. Lozinka se prikazuje samo sada; ako je
          izgubite, na kartici salona pravite novu.
        </p>
        <div className="mt-2 divide-y divide-foreground/10">
          <Row label="Sajt" value={salon.siteUrl} />
          <Row label="Admin" value={salon.adminUrl} />
          <Row label="Lozinka" value={salon.password} />
          {salon.telegramUrl ? (
            <Row label="Telegram link za vlasnika" value={salon.telegramUrl} />
          ) : null}
        </div>
      </Panel>

      <Panel
        title="Poruka za klijenta"
        action={
          <CopyButton
            text={message}
            label="Kopiraj poruku"
            className={primaryButtonClass}
          />
        }
      >
        <pre className="whitespace-pre-wrap break-words rounded-xl bg-white/70 p-3 font-sans text-sm">
          {message}
        </pre>
      </Panel>

      <Panel title="Šta dalje">
        <ol className="grid list-decimal gap-1.5 pl-5 text-sm">
          <li>
            Otvorite{" "}
            <a
              href={salon.adminUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              admin salona
            </a>{" "}
            i unesite usluge, cene, zaposlene i radno vreme.
          </li>
          <li>Pošaljite klijentu poruku iznad.</li>
          <li>
            Ako salon ima svoj domen, dodajte ga na{" "}
            <Link href={`/teren/saloni/${salon.id}`} className={linkClass}>
              kartici salona
            </Link>
            .
          </li>
        </ol>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/teren/saloni/${salon.id}`} className={primaryButtonClass}>
            Kartica salona
          </Link>
          <Link href="/teren/saloni" className={ghostButtonClass}>
            Svi saloni
          </Link>
        </div>
      </Panel>
    </div>
  );
}

export function NewSalonForm({
  agents,
  prefill,
}: {
  agents: { id: string; name: string }[];
  prefill: NewSalonPrefill;
}) {
  const { busy, error, setError, run } = useAction();
  const [created, setCreated] = useState<CreatedSalon | null>(null);
  const [name, setName] = useState(prefill.name);
  const [slug, setSlug] = useState(slugify(prefill.name));
  const [slugEdited, setSlugEdited] = useState(false);
  const [template, setTemplate] = useState<SalonTemplate>("hair");
  const [plan, setPlan] = useState<SalonPlan>(prefill.plan ?? "monthly");
  const [price, setPrice] = useState(
    String(DEFAULT_PRICE_EUR[prefill.plan ?? "monthly"]),
  );
  const [priceEdited, setPriceEdited] = useState(false);
  const [start, setStart] = useState<SalonStart>("trial");
  const [agentId, setAgentId] = useState(prefill.agentId);
  const [commission, setCommission] = useState("");
  const [contactName, setContactName] = useState(prefill.contactName);
  const [contactPhone, setContactPhone] = useState(prefill.contactPhone);
  const [domainKind, setDomainKind] = useState<DomainKind>("ours");

  if (created) return <Created salon={created} />;

  const slugOk = isValidSlug(slug);

  const submit = () => {
    const priceEur = parseEur(price);
    if (Number.isNaN(priceEur)) {
      setError("Cena nije ispravna.");
      return;
    }
    const commissionEur = commission.trim() ? parseEur(commission) : null;
    if (commissionEur !== null && Number.isNaN(commissionEur)) {
      setError("Provizija nije ispravna.");
      return;
    }
    void run(
      () =>
        createSalon({
          name,
          slug,
          template,
          plan,
          priceEur,
          start,
          agentId: agentId || null,
          commissionEur: agentId ? commissionEur : null,
          contactName,
          contactPhone,
          domainKind,
          sourceVisitId: prefill.sourceVisitId,
          sourceLeadId: prefill.sourceLeadId,
        }),
      (result) => {
        setCreated(result);
        window.scrollTo(0, 0);
      },
    );
  };

  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) submit();
      }}
    >
      {prefill.sourceLabel ? (
        <p className="rounded-xl border border-foreground/10 bg-white/55 px-3 py-2.5 text-sm text-muted">
          {prefill.sourceLabel}
        </p>
      ) : null}

      <Panel title="Salon">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ime salona">
            <input
              className={inputClass}
              value={name}
              required
              maxLength={80}
              autoFocus
              onChange={(event) => {
                setName(event.target.value);
                if (!slugEdited) setSlug(slugify(event.target.value));
              }}
              placeholder="Studio Luna"
            />
          </Field>
          <Field
            label="Adresa sajta"
            hint={
              slug
                ? slugOk
                  ? `Sajt će biti na ${slugHost(slug)}`
                  : "Samo mala slova, cifre i crtice; neke reči su rezervisane."
                : "Popunjava se sama iz imena."
            }
          >
            <input
              className={inputClass}
              value={slug}
              required
              maxLength={40}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(event.target.value.toLowerCase().replace(/\s+/g, "-"));
              }}
              placeholder="studio-luna"
            />
          </Field>
        </div>

        <p className="mt-5 text-sm font-medium">Od čega kreće</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {TEMPLATES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={template === item.id}
              onClick={() => setTemplate(item.id)}
              className={choiceClass(template === item.id)}
            >
              <span className="block font-display text-lg font-bold">
                {item.title}
              </span>
              <span className="mt-0.5 block text-xs text-muted">{item.body}</span>
            </button>
          ))}
        </div>
      </Panel>

      <Panel title="Pretplata">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm font-medium">Plan</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(["monthly", "yearly"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={plan === value}
                  onClick={() => {
                    setPlan(value);
                    if (!priceEdited) setPrice(String(DEFAULT_PRICE_EUR[value]));
                  }}
                  className={`${choiceClass(plan === value)} text-center font-semibold`}
                >
                  {PLAN_LABEL[value]}
                </button>
              ))}
            </div>
          </div>
          <Field
            label={plan === "yearly" ? "Cena za godinu (€)" : "Cena za mesec (€)"}
          >
            <input
              className={inputClass}
              value={price}
              inputMode="decimal"
              onChange={(event) => {
                setPriceEdited(true);
                setPrice(event.target.value);
              }}
            />
          </Field>
        </div>
        <fieldset className="mt-4">
          <legend className="text-sm font-medium">Početak</legend>
          <div className="mt-1.5 grid gap-2">
            {STARTS.map((item) => (
              <label key={item.id} className="flex items-start gap-3 text-sm">
                <input
                  type="radio"
                  name="start"
                  className="mt-0.5 size-5 accent-[var(--accent)]"
                  checked={start === item.id}
                  onChange={() => setStart(item.id)}
                />
                <span>
                  <span className="font-medium">{item.title}</span>
                  <span className="block text-muted">{item.body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Panel>

      <Panel title="Ko ga je doveo">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Agent">
            <select
              className={inputClass}
              value={agentId}
              onChange={(event) => setAgentId(event.target.value)}
            >
              <option value="">Bez agenta</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Provizija agentu (€)"
            hint="Ostavite prazno ako se provizija ne obračunava sada."
          >
            <input
              className={inputClass}
              value={commission}
              inputMode="decimal"
              disabled={!agentId}
              onChange={(event) => setCommission(event.target.value)}
            />
          </Field>
        </div>
      </Panel>

      <Panel title="Kontakt i domen">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kontakt osoba">
            <input
              className={inputClass}
              value={contactName}
              maxLength={80}
              onChange={(event) => setContactName(event.target.value)}
            />
          </Field>
          <Field label="Telefon">
            <input
              className={inputClass}
              value={contactPhone}
              maxLength={30}
              inputMode="tel"
              onChange={(event) => setContactPhone(event.target.value)}
            />
          </Field>
        </div>
        <p className="mt-4 text-sm font-medium">Domen</p>
        <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
          {(["ours", "own", "via_us"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={domainKind === value}
              onClick={() => setDomainKind(value)}
              className={`${choiceClass(domainKind === value)} text-center text-sm font-semibold`}
            >
              {DOMAIN_KIND_LABEL[value]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          Sajt u svakom slučaju odmah radi na našoj adresi. Sopstveni domen se
          dodaje na kartici salona.
        </p>
      </Panel>

      <ErrorNote>{error}</ErrorNote>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy || !name.trim() || !slugOk}
          className={primaryButtonClass}
        >
          {busy ? <ButtonSpinner /> : null}
          Napravi salon
        </button>
        <Link href="/teren/saloni" className={ghostButtonClass}>
          Odustani
        </Link>
      </div>
    </form>
  );
}
