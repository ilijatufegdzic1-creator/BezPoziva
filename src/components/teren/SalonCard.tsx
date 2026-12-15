"use client";

import { useState } from "react";
import {
  addCommission,
  deleteCommission,
  setCommissionPaid,
} from "@/app/teren/actions/agents";
import {
  addSalonHost,
  deleteSalonPayment,
  recordSalonPayment,
  removeSalonHost,
  resetSalonPassword,
  resetSalonTelegram,
  setSalonStatus,
  updateSalonAccount,
} from "@/app/teren/actions/salons";
import { ButtonSpinner } from "@/components/BusyButton";
import { CopyButton, handoverMessage } from "@/components/teren/CopyButton";
import {
  Badge,
  Empty,
  ErrorNote,
  Field,
  Panel,
  Stat,
  type Tone,
  ghostButtonClass,
  inputClass,
  linkClass,
  primaryButtonClass,
} from "@/components/teren/ui";
import { useAction } from "@/components/teren/use-action";
import {
  DOMAIN_KIND_LABEL,
  PAYMENT_KIND_LABEL,
  PLAN_LABEL,
  STATUS_LABEL,
  type DomainKind,
  type PaymentKind,
  type SalonPlan,
  type SalonStatus,
  formatDateKey,
  formatEur,
  nextPaidUntil,
  parseEur,
} from "@/lib/business";
import type { Commission, Salon, SalonPayment } from "@/lib/business-data";

type AgentOption = { id: string; name: string };

const statusTone: Record<SalonStatus, Tone> = {
  active: "good",
  paused: "warn",
  ended: "plain",
};

const smallButtonClass =
  "rounded-full border border-foreground/20 px-3 py-1 text-xs font-medium transition hover:border-accent hover:text-accent disabled:opacity-60";

const SETUP_PRICE_EUR = 100;

// Header: links and status ---------------------------------------------------------

function Header({ salon }: { salon: Salon }) {
  const { busy, error, run } = useAction();
  const siteUrl = `https://${salon.siteHost}`;

  const setStatus = (status: SalonStatus, question?: string) => {
    if (question && !window.confirm(question)) return;
    void run(() => setSalonStatus(salon.id, status));
  };

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-bold">{salon.name}</h1>
            <Badge tone={statusTone[salon.status]}>
              {STATUS_LABEL[salon.status]}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            {salon.status === "paused"
              ? "Sajt se vidi, ali je zakazivanje isključeno."
              : salon.status === "ended"
                ? "Sajt prikazuje poruku da nije aktivan."
                : "Sajt radi i prima rezervacije."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {salon.status !== "active" ? (
            <button
              type="button"
              disabled={busy}
              className={primaryButtonClass}
              onClick={() => setStatus("active")}
            >
              Aktiviraj
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              className={ghostButtonClass}
              onClick={() =>
                setStatus(
                  "paused",
                  "Pauzirati salon? Sajt ostaje vidljiv, ali klijenti ne mogu da zakažu.",
                )
              }
            >
              Pauziraj
            </button>
          )}
          {salon.status !== "ended" ? (
            <button
              type="button"
              disabled={busy}
              className={ghostButtonClass}
              onClick={() =>
                setStatus(
                  "ended",
                  "Ugasiti salon? Sajt će prikazivati da nije aktivan. Podaci ostaju i salon može ponovo da se aktivira.",
                )
              }
            >
              Ugasi
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-3 divide-y divide-foreground/10 border-t border-foreground/10">
        {[
          { label: "Sajt", url: siteUrl },
          { label: "Admin", url: `${siteUrl}/admin` },
        ].map((item) => (
          <div
            key={item.label}
            className="flex flex-wrap items-center justify-between gap-2 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                {item.label}
              </p>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkClass} break-all`}
              >
                {item.url.replace("https://", "")}
              </a>
            </div>
            <CopyButton text={item.url} />
          </div>
        ))}
      </div>
      <div className="mt-2">
        <ErrorNote>{error}</ErrorNote>
      </div>
    </Panel>
  );
}

// Payments -------------------------------------------------------------------------

function Payments({
  salon,
  payments,
  today,
}: {
  salon: Salon;
  payments: SalonPayment[];
  today: string;
}) {
  const { busy, error, setError, run } = useAction();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<PaymentKind>("subscription");
  const [amount, setAmount] = useState(String(salon.priceEur || ""));
  const [paidOn, setPaidOn] = useState(today);
  const [coversUntil, setCoversUntil] = useState(
    nextPaidUntil(salon.plan ?? "monthly", salon.paidUntil, today),
  );
  const [note, setNote] = useState("");

  const start = () => {
    setKind("subscription");
    setAmount(String(salon.priceEur || ""));
    setPaidOn(today);
    setCoversUntil(nextPaidUntil(salon.plan ?? "monthly", salon.paidUntil, today));
    setNote("");
    setError("");
    setOpen(true);
  };

  const submit = () => {
    const amountEur = parseEur(amount);
    if (Number.isNaN(amountEur)) {
      setError("Iznos nije ispravan.");
      return;
    }
    void run(
      () =>
        recordSalonPayment(salon.id, {
          kind,
          amountEur,
          paidOn,
          coversUntil: kind === "subscription" ? coversUntil : null,
          note,
        }),
      () => setOpen(false),
    );
  };

  return (
    <Panel
      title="Uplate"
      action={
        open ? null : (
          <button type="button" className={primaryButtonClass} onClick={start}>
            Evidentiraj uplatu
          </button>
        )
      }
    >
      <p className="text-sm">
        {salon.plan
          ? `${PLAN_LABEL[salon.plan]}, ${formatEur(salon.priceEur)}`
          : "Plan nije unet"}
        {" · "}
        {salon.paidUntil ? (
          <>
            plaćeno do <strong>{formatDateKey(salon.paidUntil)}</strong>{" "}
            <Badge
              tone={
                salon.paymentState === "overdue"
                  ? "bad"
                  : salon.paymentState === "soon"
                    ? "warn"
                    : "plain"
              }
            >
              {salon.paymentLabel}
            </Badge>
          </>
        ) : (
          "nijedna uplata pretplate nije uneta"
        )}
      </p>

      {open ? (
        <form
          className="mt-4 grid gap-4 rounded-2xl border border-foreground/10 bg-white/60 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) submit();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Za šta">
              <select
                className={inputClass}
                value={kind}
                onChange={(event) => {
                  const next = event.target.value as PaymentKind;
                  setKind(next);
                  setAmount(
                    next === "subscription"
                      ? String(salon.priceEur || "")
                      : next === "setup"
                        ? String(SETUP_PRICE_EUR)
                        : "",
                  );
                }}
              >
                {(Object.keys(PAYMENT_KIND_LABEL) as PaymentKind[]).map(
                  (value) => (
                    <option key={value} value={value}>
                      {PAYMENT_KIND_LABEL[value]}
                    </option>
                  ),
                )}
              </select>
            </Field>
            <Field label="Iznos (€)">
              <input
                className={inputClass}
                value={amount}
                inputMode="decimal"
                required
                onChange={(event) => setAmount(event.target.value)}
              />
            </Field>
            <Field label="Datum uplate">
              <input
                type="date"
                className={inputClass}
                value={paidOn}
                max={today}
                required
                onChange={(event) => setPaidOn(event.target.value)}
              />
            </Field>
            {kind === "subscription" ? (
              <Field
                label="Plaćeno do"
                hint="Izračunato po planu; promenite ako ste se drugačije dogovorili."
              >
                <input
                  type="date"
                  className={inputClass}
                  value={coversUntil}
                  required
                  onChange={(event) => setCoversUntil(event.target.value)}
                />
              </Field>
            ) : null}
          </div>
          <Field label="Napomena">
            <input
              className={inputClass}
              value={note}
              maxLength={300}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={primaryButtonClass}>
              {busy ? <ButtonSpinner /> : null}
              Sačuvaj uplatu
            </button>
            <button
              type="button"
              className={ghostButtonClass}
              onClick={() => setOpen(false)}
            >
              Odustani
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-2">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {payments.length === 0 ? (
        <div className="mt-3">
          <Empty>Još nema unetih uplata.</Empty>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-foreground/10 border-t border-foreground/10">
          {payments.map((payment) => (
            <li
              key={payment.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <p className="font-semibold">
                  {formatEur(payment.amountEur)} ·{" "}
                  {PAYMENT_KIND_LABEL[payment.kind]}
                </p>
                <p className="text-muted">
                  {formatDateKey(payment.paidOn)}
                  {payment.coversUntil
                    ? `, važi do ${formatDateKey(payment.coversUntil)}`
                    : ""}
                  {payment.note ? ` · ${payment.note}` : ""}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                className={smallButtonClass}
                onClick={() => {
                  if (
                    window.confirm(
                      "Obrisati ovu uplatu? Datum „plaćeno do” se ne menja sam; ispravite ga u podacima ako treba.",
                    )
                  ) {
                    void run(() => deleteSalonPayment(salon.id, payment.id));
                  }
                }}
              >
                Obriši
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// Account details --------------------------------------------------------------------

function Account({ salon, agents }: { salon: Salon; agents: AgentOption[] }) {
  const { busy, error, setError, run } = useAction();
  const [saved, setSaved] = useState(false);
  const [plan, setPlan] = useState<SalonPlan | "">(salon.plan ?? "");
  const [price, setPrice] = useState(String(salon.priceEur || ""));
  const [paidUntil, setPaidUntil] = useState(salon.paidUntil ?? "");
  const [agentId, setAgentId] = useState(salon.agentId ?? "");
  const [domainKind, setDomainKind] = useState<DomainKind>(salon.domainKind);
  const [domainRenewsOn, setDomainRenewsOn] = useState(
    salon.domainRenewsOn ?? "",
  );
  const [contactName, setContactName] = useState(salon.contactName);
  const [contactPhone, setContactPhone] = useState(salon.contactPhone);
  const [notes, setNotes] = useState(salon.notes);

  const submit = () => {
    const priceEur = price.trim() ? parseEur(price) : 0;
    if (Number.isNaN(priceEur)) {
      setError("Cena nije ispravna.");
      return;
    }
    setSaved(false);
    void run(
      () =>
        updateSalonAccount(salon.id, {
          plan: plan || null,
          priceEur,
          paidUntil: paidUntil || null,
          agentId: agentId || null,
          domainKind,
          domainRenewsOn: domainRenewsOn || null,
          contactName,
          contactPhone,
          notes,
        }),
      () => setSaved(true),
    );
  };

  return (
    <Panel title="Podaci">
      <form
        className="grid gap-4"
        onChange={() => setSaved(false)}
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) submit();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Plan">
            <select
              className={inputClass}
              value={plan}
              onChange={(event) => setPlan(event.target.value as SalonPlan | "")}
            >
              <option value="">Nije unet</option>
              <option value="monthly">{PLAN_LABEL.monthly}</option>
              <option value="yearly">{PLAN_LABEL.yearly}</option>
            </select>
          </Field>
          <Field label={plan === "yearly" ? "Cena za godinu (€)" : "Cena za mesec (€)"}>
            <input
              className={inputClass}
              value={price}
              inputMode="decimal"
              onChange={(event) => setPrice(event.target.value)}
            />
          </Field>
          <Field label="Plaćeno do">
            <input
              type="date"
              className={inputClass}
              value={paidUntil}
              onChange={(event) => setPaidUntil(event.target.value)}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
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
          <Field label="Domen">
            <select
              className={inputClass}
              value={domainKind}
              onChange={(event) => setDomainKind(event.target.value as DomainKind)}
            >
              {(Object.keys(DOMAIN_KIND_LABEL) as DomainKind[]).map((value) => (
                <option key={value} value={value}>
                  {DOMAIN_KIND_LABEL[value]}
                </option>
              ))}
            </select>
          </Field>
          {domainKind === "via_us" ? (
            <Field label="Domen se obnavlja" hint="Podsetnik stiže 30 dana ranije.">
              <input
                type="date"
                className={inputClass}
                value={domainRenewsOn}
                onChange={(event) => setDomainRenewsOn(event.target.value)}
              />
            </Field>
          ) : null}
        </div>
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
        <Field label="Beleške">
          <textarea
            className={`${inputClass} min-h-24`}
            value={notes}
            maxLength={4000}
            onChange={(event) => setNotes(event.target.value)}
          />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="flex items-center gap-3">
          <button type="submit" disabled={busy} className={primaryButtonClass}>
            {busy ? <ButtonSpinner /> : null}
            Sačuvaj
          </button>
          {saved ? (
            <span role="status" className="text-sm text-success">
              Sačuvano
            </span>
          ) : null}
        </div>
      </form>
    </Panel>
  );
}

// Commission -------------------------------------------------------------------------

function Commissions({
  salon,
  commissions,
  agents,
  today,
}: {
  salon: Salon;
  commissions: Commission[];
  agents: AgentOption[];
  today: string;
}) {
  const { busy, error, setError, run } = useAction();
  const [agentId, setAgentId] = useState(salon.agentId ?? "");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const submit = () => {
    const amountEur = parseEur(amount);
    if (Number.isNaN(amountEur) || amountEur <= 0) {
      setError("Iznos provizije nije ispravan.");
      return;
    }
    void run(
      () =>
        addCommission({
          agentId,
          workspaceId: salon.id,
          amountEur,
          earnedOn: today,
          note,
        }),
      () => {
        setAmount("");
        setNote("");
      },
    );
  };

  return (
    <Panel title="Provizija agentu">
      {commissions.length === 0 ? (
        <Empty>Za ovaj salon nema upisane provizije.</Empty>
      ) : (
        <ul className="divide-y divide-foreground/10">
          {commissions.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
            >
              <div className="min-w-0">
                <p className="font-semibold">
                  {formatEur(item.amountEur)} · {item.agentName}
                </p>
                <p className="text-muted">
                  {formatDateKey(item.earnedOn)}
                  {item.note ? ` · ${item.note}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {item.paidOn ? (
                  <Badge tone="good">
                    Isplaćeno {formatDateKey(item.paidOn)}
                  </Badge>
                ) : (
                  <Badge tone="warn">Nije isplaćeno</Badge>
                )}
                <button
                  type="button"
                  disabled={busy}
                  className={smallButtonClass}
                  onClick={() =>
                    void run(() => setCommissionPaid(item.id, !item.paidOn))
                  }
                >
                  {item.paidOn ? "Vrati" : "Isplaćeno"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className={smallButtonClass}
                  onClick={() => {
                    if (window.confirm("Obrisati ovu proviziju?")) {
                      void run(() => deleteCommission(item.id));
                    }
                  }}
                >
                  Obriši
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {agents.length > 0 ? (
        <form
          className="mt-3 grid gap-3 border-t border-foreground/10 pt-3 sm:grid-cols-[1fr_8rem_1fr_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) submit();
          }}
        >
          <Field label="Agent">
            <select
              className={inputClass}
              value={agentId}
              required
              onChange={(event) => setAgentId(event.target.value)}
            >
              <option value="">Izaberite</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Iznos (€)">
            <input
              className={inputClass}
              value={amount}
              inputMode="decimal"
              required
              onChange={(event) => setAmount(event.target.value)}
            />
          </Field>
          <Field label="Napomena">
            <input
              className={inputClass}
              value={note}
              maxLength={300}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          <button
            type="submit"
            disabled={busy || !agentId}
            className={ghostButtonClass}
          >
            Dodaj
          </button>
        </form>
      ) : null}
      <div className="mt-2">
        <ErrorNote>{error}</ErrorNote>
      </div>
    </Panel>
  );
}

// Domains ----------------------------------------------------------------------------

function Domains({ salon }: { salon: Salon }) {
  const { busy, error, run } = useAction();
  const [domain, setDomain] = useState("");
  const custom = salon.hosts.filter((item) => !item.isPrimary);

  return (
    <Panel title="Adrese sajta">
      <ul className="divide-y divide-foreground/10">
        {salon.hosts.map((item) => (
          <li
            key={item.host}
            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
          >
            <div className="min-w-0">
              <a
                href={`https://${item.host}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkClass} break-all`}
              >
                {item.host}
              </a>
              <p className="text-muted">
                {item.isPrimary
                  ? "Naša adresa, uvek radi"
                  : "Domen salona"}
              </p>
            </div>
            {item.isPrimary ? null : (
              <button
                type="button"
                disabled={busy}
                className={smallButtonClass}
                onClick={() => {
                  if (window.confirm(`Ukloniti ${item.host} sa ovog salona?`)) {
                    void run(() => removeSalonHost(salon.id, item.host));
                  }
                }}
              >
                Ukloni
              </button>
            )}
          </li>
        ))}
      </ul>

      <form
        className="mt-3 grid gap-3 border-t border-foreground/10 pt-3 sm:grid-cols-[1fr_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          if (busy) return;
          void run(
            () => addSalonHost(salon.id, domain),
            () => setDomain(""),
          );
        }}
      >
        <Field label="Dodaj domen salona">
          <input
            className={inputClass}
            value={domain}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="mojsalon.rs"
            onChange={(event) => setDomain(event.target.value)}
          />
        </Field>
        <button
          type="submit"
          disabled={busy || !domain.trim()}
          className={ghostButtonClass}
        >
          Dodaj
        </button>
      </form>
      <div className="mt-2">
        <ErrorNote>{error}</ErrorNote>
      </div>

      {custom.length > 0 ? (
        <div className="mt-3 rounded-2xl border border-foreground/10 bg-white/60 p-4 text-sm">
          <p className="font-semibold">Da domen proradi</p>
          <ol className="mt-2 grid list-decimal gap-1.5 pl-5">
            <li>
              Domen se dodaje u Vercel projekat <strong>bezpoziva</strong>{" "}
              (Settings → Domains), i sa „www” i bez.
            </li>
            <li>
              Kod registra domena unose se zapisi koje Vercel tada prikaže.
              Obično su to: za domen bez „www” zapis <strong>A</strong> sa
              vrednošću <code>76.76.21.21</code>, a za „www” zapis{" "}
              <strong>CNAME</strong> sa vrednošću{" "}
              <code>cname.vercel-dns.com</code>.
            </li>
            <li>
              Sajt se na domenu otvara kada se zapisi prošire, najčešće za manje
              od sat vremena.
            </li>
          </ol>
        </div>
      ) : null}
    </Panel>
  );
}

// Access: password and Telegram --------------------------------------------------------

function Access({
  salon,
  telegramUrl: initialTelegramUrl,
}: {
  salon: Salon;
  telegramUrl: string;
}) {
  const { busy, error, run } = useAction();
  const [password, setPassword] = useState("");
  const [telegramUrl, setTelegramUrl] = useState(initialTelegramUrl);
  const siteUrl = `https://${salon.siteHost}`;

  return (
    <Panel title="Pristup">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="font-semibold">Lozinka za admin</p>
          <p className="mt-0.5 text-sm text-muted">
            Lozinka se ne čuva u čitljivom obliku. Ako je vlasnik izgubi,
            napravite novu; stara tada prestaje da važi.
          </p>
          <button
            type="button"
            disabled={busy}
            className={`${ghostButtonClass} mt-3`}
            onClick={() => {
              if (
                window.confirm(
                  "Napraviti novu lozinku? Stara odmah prestaje da važi.",
                )
              ) {
                void run(
                  () => resetSalonPassword(salon.id),
                  (result) => setPassword(result.password),
                );
              }
            }}
          >
            Nova lozinka
          </button>
        </div>
        <div>
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            Telegram
            {salon.telegramChats > 0 ? (
              <Badge tone="good">
                Povezano: {salon.telegramChats}
              </Badge>
            ) : (
              <Badge tone="warn">Nije povezan</Badge>
            )}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            Vlasnik otvori link na telefonu i pritisne Start. Posle toga mu
            stižu nove rezervacije i večernji pregled.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {telegramUrl ? (
              <CopyButton text={telegramUrl} label="Kopiraj link" />
            ) : (
              <span className="text-sm text-muted">
                Link nije dostupan: bot nije podešen na ovom okruženju.
              </span>
            )}
            <button
              type="button"
              disabled={busy}
              className={ghostButtonClass}
              onClick={() => {
                if (
                  window.confirm(
                    "Napraviti novi link? Svi povezani telefoni se odjavljuju i stari link prestaje da važi.",
                  )
                ) {
                  void run(
                    () => resetSalonTelegram(salon.id),
                    (result) => setTelegramUrl(result.telegramUrl),
                  );
                }
              }}
            >
              Novi link
            </button>
          </div>
        </div>
      </div>
      <div className="mt-2">
        <ErrorNote>{error}</ErrorNote>
      </div>

      {password ? (
        <div className="mt-4 rounded-2xl border border-accent/40 bg-accent/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Nova lozinka, prikazuje se samo sada
              </p>
              <p className="font-mono text-lg font-semibold">{password}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={password} />
              <CopyButton
                label="Kopiraj poruku za klijenta"
                text={handoverMessage({
                  siteUrl,
                  adminUrl: `${siteUrl}/admin`,
                  password,
                  telegramUrl,
                })}
              />
            </div>
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

// The card ---------------------------------------------------------------------------

export function SalonCard({
  salon,
  payments,
  commissions,
  agents,
  telegramUrl,
  today,
  lastBookingLabel,
}: {
  salon: Salon;
  payments: SalonPayment[];
  commissions: Commission[];
  agents: AgentOption[];
  telegramUrl: string;
  today: string;
  lastBookingLabel: string;
}) {
  return (
    <div className="grid gap-5">
      <Header salon={salon} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Rezervacije, 7 dana" value={String(salon.bookings7d)} />
        <Stat label="Rezervacije, 30 dana" value={String(salon.bookings30d)} />
        <Stat label="Posete, 30 dana" value={String(salon.visits30d)} />
        <Stat
          label="Poslednja rezervacija"
          value={lastBookingLabel || "—"}
          compact
        />
      </div>
      <Payments salon={salon} payments={payments} today={today} />
      <Access salon={salon} telegramUrl={telegramUrl} />
      <Domains salon={salon} />
      <Account salon={salon} agents={agents} />
      <Commissions
        salon={salon}
        commissions={commissions}
        agents={agents}
        today={today}
      />
    </div>
  );
}
