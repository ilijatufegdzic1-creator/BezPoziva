"use client";

import { type ReactNode, useRef, useState } from "react";
import { updateSlotRules } from "@/app/admin/actions/settings";
import { AccentSwitch } from "@/components/AccentSwitch";
import { PendingLink } from "@/components/PendingLink";
import { errorText, ShownError } from "@/lib/error-text";
import {
  CANCEL_NOTICE_OPTIONS,
  HORIZON_OPTIONS,
  MIN_NOTICE_OPTIONS,
  SLOT_BUFFER_OPTIONS,
  SLOT_PRESETS,
  SLOT_STEP_OPTIONS,
  type SlotRules,
  horizonLabel,
  hoursLabel,
  slotPresetOf,
} from "@/lib/slot-rules";
import { SAMPLE_TAKEN, sampleSlots } from "@/lib/slot-rules-sample";

function Choice<T extends string | number>({
  title,
  detail,
  value,
  options,
  label,
  onChange,
}: {
  title: string;
  detail?: string;
  value: T;
  options: readonly T[];
  label: (option: T) => string;
  onChange: (option: T) => void;
}) {
  return (
    <div>
      <p className="font-medium">{title}</p>
      {detail ? <p className="mt-0.5 text-sm text-muted">{detail}</p> : null}
      <div
        role="radiogroup"
        aria-label={title}
        className="mt-2 flex flex-wrap gap-2"
      >
        {options.map((option) => {
          const selected = option === value;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option)}
              className={`rounded-full border px-4 py-2 text-sm transition ${
                selected
                  ? "border-accent bg-accent text-on-accent"
                  : "border-accent-muted/30 bg-surface text-muted hover:border-accent hover:text-accent-text"
              }`}
            >
              {label(option)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Toggle({
  title,
  detail,
  checked,
  onChange,
}: {
  title: string;
  detail: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted">{detail}</p>
      </div>
      <AccentSwitch checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-accent-muted/25 bg-surface p-4 sm:p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-4 grid gap-5">{children}</div>
    </section>
  );
}

const noticeLabel = (minutes: number) =>
  minutes === 0 ? "Do početka" : `${hoursLabel(minutes)} ranije`;

/** The rules for what clients book online; each choice saves at once. */
export function SlotRulesSection({ initial }: { initial: SlotRules }) {
  const [rules, setRules] = useState(initial);
  const [error, setError] = useState("");
  const [showDetails, setShowDetails] = useState(() => !slotPresetOf(initial));
  const saved = useRef(initial);
  const latest = useRef(0);

  const change = (patch: Partial<SlotRules>) => {
    const request = ++latest.current;
    setRules((current) => ({ ...current, ...patch }));
    setError("");
    void updateSlotRules(patch)
      .then((result) => {
        if (!result.ok) throw new ShownError(result.error);
        saved.current = { ...saved.current, ...patch };
      })
      .catch((failure: unknown) => {
        if (request !== latest.current) return;
        setRules(saved.current);
        setError(
          errorText(failure, "Čuvanje nije uspelo."),
        );
      });
  };

  const preset = slotPresetOf(rules);
  const offered = sampleSlots(rules);

  return (
    <div className="grid max-w-2xl gap-6">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/40 bg-surface p-3 text-sm text-danger"
        >
          Izmena nije sačuvana. {error}
        </p>
      ) : null}

      <Card title="Kako se popunjava dan">
        <div
          role="radiogroup"
          aria-label="Kako se popunjava dan"
          className="grid gap-2 sm:grid-cols-3"
        >
          {SLOT_PRESETS.map((item) => {
            const selected = preset?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => change(item.fill)}
                className={`rounded-xl border p-3 text-left transition ${
                  selected
                    ? "border-accent bg-accent-tint"
                    : "border-accent-muted/30 hover:border-accent"
                }`}
              >
                <span className="block font-medium">{item.label}</span>
                <span className="mt-0.5 block text-sm text-muted">
                  {item.detail}
                </span>
                {item.id === "no-gaps" ? (
                  <span className="mt-1 block text-xs font-medium text-accent-text">
                    Preporuka
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="rounded-xl bg-background p-4">
          <p className="text-sm font-medium">Primer: šta klijent vidi</p>
          <p className="mt-0.5 text-sm text-muted">
            Usluga od 45 min, radno vreme 9–17 h, već zauzeto{" "}
            {SAMPLE_TAKEN.map(({ from, to }) => `${from}–${to}`).join(" i ")}.
          </p>
          <ul aria-live="polite" className="mt-3 flex flex-wrap gap-1.5">
            {offered.map((time) => (
              <li
                key={time}
                className="rounded-lg border border-accent-muted/30 bg-surface px-2.5 py-1 text-sm tabular-nums"
              >
                {time}
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          aria-expanded={showDetails}
          onClick={() => setShowDetails((open) => !open)}
          className="w-fit text-sm text-accent-text underline-offset-2 hover:underline"
        >
          {showDetails ? "Sakrij pojedinačna pravila" : "Podesi pojedinačno"}
        </button>

        {showDetails ? (
          <div className="grid gap-5 border-t border-accent-muted/20 pt-5">
            <Choice
              title="Razmak između ponuđenih vremena"
              value={rules.stepMinutes}
              options={SLOT_STEP_OPTIONS}
              label={(option) => `${option} min`}
              onChange={(stepMinutes) => change({ stepMinutes })}
            />
            <Toggle
              title="Ponudi odmah posle prethodnog termina"
              detail="Ako se termin završava u 9:45, klijent može u 9:45."
              checked={rules.offerAfter}
              onChange={(offerAfter) =>
                change(
                  offerAfter
                    ? { offerAfter }
                    : { offerAfter, onlyAdjacent: false },
                )
              }
            />
            <Toggle
              title="Ponudi tik pre sledećeg termina"
              detail="Usluga se završava baš kad sledeća počinje."
              checked={rules.offerBefore}
              onChange={(offerBefore) =>
                change(
                  offerBefore
                    ? { offerBefore }
                    : { offerBefore, onlyAdjacent: false },
                )
              }
            />
            <Toggle
              title="Dozvoli rupe kraće od najkraće usluge"
              detail="Isključeno: ne nudi vreme posle kog između dva termina ostaje rupa u koju ništa ne staje. Ako drugih vremena nema, ipak ga nudi."
              checked={rules.shortGaps}
              onChange={(shortGaps) => change({ shortGaps })}
            />
            <Toggle
              title="Samo uz već zakazane termine"
              detail="Dan se popunjava redom. Prazan dan nudi sva vremena."
              checked={rules.onlyAdjacent}
              onChange={(onlyAdjacent) =>
                change(
                  onlyAdjacent
                    ? { onlyAdjacent, offerAfter: true, offerBefore: true }
                    : { onlyAdjacent },
                )
              }
            />
            <Choice
              title="Pauza između termina"
              detail="Vreme za čišćenje i pripremu, koje klijentima nije ponuđeno."
              value={rules.bufferMinutes}
              options={SLOT_BUFFER_OPTIONS}
              label={(option) => (option === 0 ? "Bez pauze" : `${option} min`)}
              onChange={(bufferMinutes) => change({ bufferMinutes })}
            />
          </div>
        ) : null}
      </Card>

      <Card title="Kada klijent može da zakaže">
        <Choice
          title="Najkasnije pre termina"
          value={rules.minNoticeMinutes}
          options={MIN_NOTICE_OPTIONS}
          label={(option) =>
            option === 0 ? "Bez ograničenja" : hoursLabel(option)
          }
          onChange={(minNoticeMinutes) => change({ minNoticeMinutes })}
        />
        <Choice
          title="Najdalje unapred"
          value={rules.horizon}
          options={HORIZON_OPTIONS}
          label={horizonLabel}
          onChange={(horizon) => change({ horizon })}
        />
      </Card>

      <Card title="Otkazivanje i promena preko linka">
        <Choice
          title="Klijent može sam da otkaže ili promeni termin"
          detail="Posle tog roka vidi telefon salona i poruku da pozove."
          value={rules.cancelNoticeMinutes}
          options={CANCEL_NOTICE_OPTIONS}
          label={noticeLabel}
          onChange={(cancelNoticeMinutes) => change({ cancelNoticeMinutes })}
        />
      </Card>

      <p className="text-sm text-muted">
        Već zakazani termini se ne menjaju. Da li se rezervacije potvrđuju same
        birate na strani{" "}
        <PendingLink
          href="/admin/rezervacije"
          className="text-accent-text underline-offset-2 hover:underline"
        >
          Čekaju
        </PendingLink>
        , a da li klijent bira jednu ili više usluga na strani{" "}
        <PendingLink
          href="/admin/usluge"
          className="text-accent-text underline-offset-2 hover:underline"
        >
          Usluge
        </PendingLink>
        .
      </p>
    </div>
  );
}
