"use client";

import Link from "next/link";
import { useState } from "react";
import { updateLead } from "@/app/teren/actions/leads";
import {
  Badge,
  Empty,
  ErrorNote,
  type Tone,
  ghostButtonClass,
  inputClass,
  linkClass,
  primaryButtonClass,
} from "@/components/teren/ui";
import { useAction } from "@/components/teren/use-action";
import { LEAD_STATUS_LABEL, type LeadStatus } from "@/lib/business";
import type { Lead } from "@/lib/business-data";

const tone: Record<LeadStatus, Tone> = {
  new: "warn",
  contacted: "plain",
  won: "good",
  lost: "plain",
};

const STATUSES: LeadStatus[] = ["new", "contacted", "won", "lost"];

function LeadRow({ lead, dateLabel }: { lead: Lead; dateLabel: string }) {
  const { busy, error, run } = useAction();
  const [notes, setNotes] = useState(lead.notes);
  const dirty = notes.trim() !== lead.notes.trim();

  const save = (status: LeadStatus) =>
    void run(() => updateLead(lead.id, { status, notes }));

  return (
    <li className="rounded-2xl border border-foreground/10 bg-white/55 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-display text-xl font-bold">
            {lead.salon || lead.name}
            <Badge tone={tone[lead.status]}>
              {LEAD_STATUS_LABEL[lead.status]}
            </Badge>
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {lead.name}
            {lead.address ? ` · ${lead.address}` : ""} · {dateLabel}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {lead.phone ? (
            <a href={`tel:${lead.phone}`} className={ghostButtonClass}>
              {lead.phone}
            </a>
          ) : null}
          {lead.workspaceId ? (
            <Link
              href={`/teren/saloni/${lead.workspaceId}`}
              className={primaryButtonClass}
            >
              Otvori salon
            </Link>
          ) : (
            <Link
              href={`/teren/saloni/novi?upit=${lead.id}`}
              className={primaryButtonClass}
            >
              Napravi salon
            </Link>
          )}
        </div>
      </div>

      {lead.message ? (
        <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-white/70 p-3 text-sm">
          {lead.message}
        </p>
      ) : null}

      <div className="mt-3 grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
        <label className="grid gap-1.5 text-sm font-medium">
          Status
          <select
            className={inputClass}
            value={lead.status}
            disabled={busy}
            onChange={(event) => save(event.target.value as LeadStatus)}
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {LEAD_STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Beleška
          <input
            className={inputClass}
            value={notes}
            maxLength={2000}
            placeholder="Šta ste se dogovorili"
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={busy || !dirty}
          className={ghostButtonClass}
          onClick={() => save(lead.status)}
        >
          Sačuvaj
        </button>
      </div>
      <div className="mt-2">
        <ErrorNote>{error}</ErrorNote>
      </div>
    </li>
  );
}

export function LeadsList({
  leads,
  dateLabels,
}: {
  leads: Lead[];
  /** Lead id -> date as shown, formatted on the server. */
  dateLabels: Record<string, string>;
}) {
  const [filter, setFilter] = useState<LeadStatus | "open" | "all">("open");
  const shown = leads.filter((lead) =>
    filter === "all"
      ? true
      : filter === "open"
        ? lead.status === "new" || lead.status === "contacted"
        : lead.status === filter,
  );

  return (
    <>
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {(
          [
            ["open", "Otvoreni"],
            ["won", LEAD_STATUS_LABEL.won],
            ["lost", LEAD_STATUS_LABEL.lost],
            ["all", "Svi"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition ${
              filter === value
                ? "border-surface bg-surface text-background"
                : "border-foreground/20 hover:border-accent hover:text-accent"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="mt-4">
          <Empty>
            {leads.length === 0 ? (
              <>
                Još nema upita. Stižu sa{" "}
                <Link href="/site/kontakt" className={linkClass}>
                  kontakt forme
                </Link>
                .
              </>
            ) : (
              "Nema upita za ovaj filter."
            )}
          </Empty>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3">
          {shown.map((lead) => (
            <LeadRow
              key={`${lead.id}-${lead.status}-${lead.notes}`}
              lead={lead}
              dateLabel={dateLabels[lead.id] ?? ""}
            />
          ))}
        </ul>
      )}
    </>
  );
}
