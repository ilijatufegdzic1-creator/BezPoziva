"use client";

import Link from "next/link";
import { useState } from "react";
import {
  addAgent,
  addCommission,
  deleteCommission,
  payAgentInFull,
  setAgentActive,
  setCommissionPaid,
} from "@/app/teren/actions/agents";
import { ButtonSpinner } from "@/components/BusyButton";
import {
  Badge,
  Empty,
  ErrorNote,
  Field,
  Panel,
  ghostButtonClass,
  inputClass,
  linkClass,
  primaryButtonClass,
} from "@/components/teren/ui";
import { useAction } from "@/components/teren/use-action";
import { formatDateKey, formatEur, parseEur, plural } from "@/lib/business";
import type { Agent, Commission } from "@/lib/business-data";

const smallButtonClass =
  "rounded-full border border-foreground/20 px-3 py-1 text-xs font-medium transition hover:border-accent hover:text-accent disabled:opacity-60";

function AgentRow({ agent }: { agent: Agent }) {
  const { busy, error, run } = useAction();
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-display text-xl font-bold">
            {agent.name}
            {agent.active ? null : <Badge>Neaktivan</Badge>}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {agent.visits}{" "}
            {plural(agent.visits, "obilazak", "obilaska", "obilazaka")} ·{" "}
            {agent.purchasedVisits} kupilo ·{" "}
            {agent.salons > 0 ? (
              <Link
                href={`/teren/saloni?agent=${agent.id}`}
                className={linkClass}
              >
                {agent.salons} {plural(agent.salons, "salon", "salona", "salona")}
              </Link>
            ) : (
              "0 salona"
            )}
            {agent.salons !== agent.activeSalons
              ? ` (aktivnih ${agent.activeSalons})`
              : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <span>
            <span className="block text-xs uppercase tracking-wide text-muted">
              Zaradio
            </span>
            <span className="font-semibold tabular-nums">
              {formatEur(agent.earnedEur)}
            </span>
          </span>
          <span>
            <span className="block text-xs uppercase tracking-wide text-muted">
              Isplaćeno
            </span>
            <span className="font-semibold tabular-nums">
              {formatEur(agent.paidEur)}
            </span>
          </span>
          <span>
            <span className="block text-xs uppercase tracking-wide text-muted">
              Dug
            </span>
            <span
              className={`font-semibold tabular-nums ${
                agent.owedEur > 0 ? "text-danger" : ""
              }`}
            >
              {formatEur(agent.owedEur)}
            </span>
          </span>
          <span className="flex gap-2">
            {agent.owedEur > 0 ? (
              <button
                type="button"
                disabled={busy}
                className={smallButtonClass}
                onClick={() => {
                  if (
                    window.confirm(
                      `Označiti da je agentu ${agent.name} isplaćeno ${formatEur(agent.owedEur)}?`,
                    )
                  ) {
                    void run(() => payAgentInFull(agent.id));
                  }
                }}
              >
                Isplaćeno sve
              </button>
            ) : null}
            <button
              type="button"
              disabled={busy}
              className={smallButtonClass}
              onClick={() =>
                void run(() => setAgentActive(agent.id, !agent.active))
              }
            >
              {agent.active ? "Isključi" : "Uključi"}
            </button>
          </span>
        </div>
      </div>
      <div className="mt-1">
        <ErrorNote>{error}</ErrorNote>
      </div>
    </li>
  );
}

function NewAgent() {
  const { busy, error, run } = useAction();
  const [name, setName] = useState("");
  return (
    <form
      className="mt-3 grid gap-3 border-t border-foreground/10 pt-3 sm:grid-cols-[1fr_auto] sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        void run(
          () => addAgent(name),
          () => setName(""),
        );
      }}
    >
      <Field
        label="Novi agent"
        hint="Pojavljuje se i na stranici za obilaske, gde agent bira svoje ime."
      >
        <input
          className={inputClass}
          value={name}
          maxLength={60}
          placeholder="Ime"
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <button
        type="submit"
        disabled={busy || !name.trim()}
        className={ghostButtonClass}
      >
        {busy ? <ButtonSpinner /> : null}
        Dodaj
      </button>
      <div className="sm:col-span-2">
        <ErrorNote>{error}</ErrorNote>
      </div>
    </form>
  );
}

function NewCommission({
  agents,
  salons,
  today,
}: {
  agents: Agent[];
  salons: { id: string; name: string; agentId: string | null }[];
  today: string;
}) {
  const { busy, error, setError, run } = useAction();
  const [agentId, setAgentId] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [amount, setAmount] = useState("");
  const [earnedOn, setEarnedOn] = useState(today);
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
          workspaceId: workspaceId || null,
          amountEur,
          earnedOn,
          note,
        }),
      () => {
        setAmount("");
        setNote("");
      },
    );
  };

  return (
    <form
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_7rem_10rem]"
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
          {agents
            .filter((agent) => agent.active)
            .map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
        </select>
      </Field>
      <Field label="Za salon">
        <select
          className={inputClass}
          value={workspaceId}
          onChange={(event) => {
            setWorkspaceId(event.target.value);
            const salon = salons.find((item) => item.id === event.target.value);
            if (salon?.agentId && !agentId) setAgentId(salon.agentId);
          }}
        >
          <option value="">Nije vezano za salon</option>
          {salons.map((salon) => (
            <option key={salon.id} value={salon.id}>
              {salon.name}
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
      <Field label="Datum">
        <input
          type="date"
          className={inputClass}
          value={earnedOn}
          required
          onChange={(event) => setEarnedOn(event.target.value)}
        />
      </Field>
      <div className="sm:col-span-2 lg:col-span-3">
        <Field label="Napomena">
          <input
            className={inputClass}
            value={note}
            maxLength={300}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </div>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={busy || !agentId}
          className={`${primaryButtonClass} w-full`}
        >
          {busy ? <ButtonSpinner /> : null}
          Upiši
        </button>
      </div>
      <div className="sm:col-span-2 lg:col-span-4">
        <ErrorNote>{error}</ErrorNote>
      </div>
    </form>
  );
}

function CommissionRow({ item }: { item: Commission }) {
  const { busy, error, run } = useAction();
  return (
    <li className="py-2.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">
            {formatEur(item.amountEur)} · {item.agentName}
          </p>
          <p className="text-muted">
            {formatDateKey(item.earnedOn)}
            {item.workspaceId ? (
              <>
                {" · "}
                <Link
                  href={`/teren/saloni/${item.workspaceId}`}
                  className={linkClass}
                >
                  {item.salonName || "salon"}
                </Link>
              </>
            ) : null}
            {item.note ? ` · ${item.note}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {item.paidOn ? (
            <Badge tone="good">Isplaćeno {formatDateKey(item.paidOn)}</Badge>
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
      </div>
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}

export function AgentsPanel({
  agents,
  commissions,
  salons,
  today,
}: {
  agents: Agent[];
  commissions: Commission[];
  salons: { id: string; name: string; agentId: string | null }[];
  today: string;
}) {
  return (
    <div className="grid gap-5">
      <Panel>
        {agents.length === 0 ? (
          <Empty>Još nema agenata.</Empty>
        ) : (
          <ul className="divide-y divide-foreground/10">
            {agents.map((agent) => (
              <AgentRow key={agent.id} agent={agent} />
            ))}
          </ul>
        )}
        <NewAgent />
      </Panel>

      <Panel title="Upiši proviziju">
        <NewCommission agents={agents} salons={salons} today={today} />
      </Panel>

      <Panel title="Provizije">
        {commissions.length === 0 ? (
          <Empty>Još nema upisanih provizija.</Empty>
        ) : (
          <ul className="divide-y divide-foreground/10">
            {commissions.map((item) => (
              <CommissionRow key={item.id} item={item} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
