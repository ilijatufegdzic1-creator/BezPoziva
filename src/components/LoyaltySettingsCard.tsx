"use client";

import { type ReactNode, useId, useState } from "react";
import { saveLoyaltySettings } from "@/app/admin/actions/clients";
import { AccentSwitch } from "@/components/AccentSwitch";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LoyaltyCard } from "@/components/LoyaltyCard";
import { SaveButton } from "@/components/SaveButton";
import {
  UnsavedBar,
  unsavedBarGhostButton,
  unsavedBarPrimaryButton,
} from "@/components/UnsavedBar";
import { CURRENCIES, todayInSalon } from "@/lib/booking";
import {
  type LoyaltyCurrency,
  type LoyaltySettings,
  LOYALTY_MAX_GOAL,
  LOYALTY_MAX_REWARD,
  LOYALTY_MAX_TEXT,
  LOYALTY_MAX_TITLE,
  formatLoyaltyAmount,
  loyaltyChangeRecounts,
  loyaltyPeriodLabel,
  parseLoyaltyAmount,
  stampsWord,
} from "@/lib/loyalty";

const DEFAULT_GOAL = 10;

const REWARD_IDEAS = [
  "Besplatna usluga po izboru",
  "50% popusta na sledeći termin",
  "Poklon proizvod",
];

const inputClass =
  "w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground";

const blankClass = (invalid: boolean) =>
  `rounded-t-lg border-0 border-b-2 bg-accent-muted/20 px-2 py-1 text-[17px] leading-normal font-semibold text-foreground placeholder:font-normal placeholder:text-muted ${
    invalid ? "border-danger" : "border-accent"
  }`;

const stepButtonClass =
  "grid size-9 place-items-center rounded-full border border-accent-muted/40 text-lg leading-none transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40";

/** The form as typed: the amount is text until it is saved. */
type Draft = {
  amount: string;
  currency: LoyaltyCurrency;
  goal: number;
  reward: string;
  startsOn: string;
  endsOn: string;
  title: string;
  text: string;
};

type FieldError = { field: "amount" | "reward" | "period"; message: string };

const draftFrom = (settings: LoyaltySettings): Draft => ({
  amount:
    settings.moneyPerPoint == null
      ? ""
      : formatLoyaltyAmount(settings.moneyPerPoint),
  currency: settings.currency,
  goal: settings.pointsGoal ?? DEFAULT_GOAL,
  reward: settings.reward,
  startsOn: settings.startsOn,
  endsOn: settings.endsOn,
  title: settings.title,
  text: settings.text,
});

const sameDraft = (a: Draft, b: Draft) =>
  a.currency === b.currency &&
  a.goal === b.goal &&
  a.startsOn === b.startsOn &&
  a.endsOn === b.endsOn &&
  a.reward.trim() === b.reward.trim() &&
  a.title.trim() === b.title.trim() &&
  a.text.trim() === b.text.trim() &&
  // „2000“ and „2.000“ are the same amount.
  Object.is(parseLoyaltyAmount(a.amount), parseLoyaltyAmount(b.amount));

const draftError = (draft: Draft): FieldError | null => {
  const amount = parseLoyaltyAmount(draft.amount);
  if (amount == null) {
    return { field: "amount", message: "Unesite iznos za 1 pečat." };
  }
  if (Number.isNaN(amount) || amount <= 0) {
    return { field: "amount", message: "Neispravan iznos za 1 pečat." };
  }
  if (!draft.reward.trim()) {
    return { field: "reward", message: "Unesite nagradu." };
  }
  if (draft.startsOn && draft.endsOn && draft.endsOn < draft.startsOn) {
    return {
      field: "period",
      message: "Datum završetka mora biti posle datuma početka.",
    };
  }
  return null;
};

/** A part of the form that stays folded to one line until it is needed. */
function FoldedPart({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const bodyId = useId();
  return (
    <div className="border-t border-accent-muted/20 pt-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="mt-0.5 text-[13px] text-muted">{summary}</p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          aria-label={`${open ? "Zatvori" : "Promeni"}: ${title}`}
          onClick={onToggle}
          className="shrink-0 rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
        >
          {open ? "Zatvori" : "Promeni"}
        </button>
      </div>
      <div id={bodyId} hidden={!open} className="mt-3">
        {children}
      </div>
    </div>
  );
}

/**
 * The program is filled in as one sentence, with the client's card right
 * under it. Nothing reaches clients before „Sačuvaj“.
 */
export function LoyaltySettingsCard({
  initial,
  onSaved,
}: {
  initial: LoyaltySettings;
  onSaved: (settings: LoyaltySettings) => void;
}) {
  const [saved, setSaved] = useState(initial);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [draft, setDraft] = useState(() => draftFrom(initial));
  const [periodOpen, setPeriodOpen] = useState(false);
  const [wordsOpen, setWordsOpen] = useState(false);
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState<"off" | "recount" | null>(null);
  const amountId = useId();
  const rewardId = useId();
  const errorId = useId();

  const change = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setFieldError(null);
    setError("");
  };

  const discard = () => {
    setDraft(draftFrom(saved));
    setEnabled(saved.enabled);
    setFieldError(null);
    setError("");
  };

  const commit = async (next: LoyaltySettings) => {
    const result = await saveLoyaltySettings(next);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError("");
    setFieldError(null);
    setSaved(result.settings);
    setEnabled(result.settings.enabled);
    setDraft(draftFrom(result.settings));
    onSaved(result.settings);
    return true;
  };

  const amount = parseLoyaltyAmount(draft.amount);
  const next: LoyaltySettings = {
    enabled: true,
    startsOn: draft.startsOn,
    endsOn: draft.endsOn,
    moneyPerPoint: amount != null && amount > 0 ? amount : null,
    currency: draft.currency,
    pointsGoal: draft.goal,
    reward: draft.reward.trim(),
    title: draft.title.trim(),
    text: draft.text.trim(),
  };

  const handleSave = async () => {
    const problem = draftError(draft);
    if (problem) {
      setFieldError(problem);
      if (problem.field === "period") setPeriodOpen(true);
      else {
        document
          .getElementById(problem.field === "amount" ? amountId : rewardId)
          ?.focus();
      }
      return false;
    }
    if (loyaltyChangeRecounts(saved, next, todayInSalon())) {
      setConfirming("recount");
      return false;
    }
    return commit(next);
  };

  const handleToggle = (on: boolean) => {
    setError("");
    setFieldError(null);
    if (!on && saved.enabled) {
      setConfirming("off");
      return;
    }
    setEnabled(on);
    // The first time, stamps start today. Without a start every earlier
    // appointment counts, and some clients would have a reward at once.
    if (on && saved.moneyPerPoint == null && !draft.startsOn) {
      setDraft((current) => ({ ...current, startsOn: todayInSalon() }));
    }
  };

  const unsaved =
    enabled && (!saved.enabled || !sameDraft(draft, draftFrom(saved)));
  const invalid = (field: FieldError["field"]) => fieldError?.field === field;
  const fieldMessage = (field: FieldError["field"]) =>
    invalid(field) ? (
      <p id={errorId} className="mt-2 text-sm text-danger">
        {fieldError?.message}
      </p>
    ) : null;
  const writtenTitle = draft.title.trim() !== "";
  const writtenText = draft.text.trim() !== "";

  return (
    <div className="grid max-w-xl gap-4">
      <section className="rounded-xl border border-accent-muted/25 bg-surface p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">Program lojalnosti</h2>
            {!enabled ? (
              <p className="mt-1 text-sm text-muted">
                Isključen. Kad ga uključite, klijent skuplja pečate prema tome
                koliko potroši i dobija nagradu koju sami odredite.
              </p>
            ) : null}
          </div>
          <AccentSwitch
            checked={enabled}
            onChange={handleToggle}
            label="Program lojalnosti"
          />
        </div>

        {enabled ? (
          <div className="mt-3 grid gap-5">
            <div>
              <div className="text-[17px] leading-[2.75rem]">
                <label htmlFor={amountId}>Za svakih</label>{" "}
                <span className="whitespace-nowrap">
                  <input
                    id={amountId}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={draft.amount}
                    maxLength={12}
                    onChange={(event) => change({ amount: event.target.value })}
                    onBlur={() => {
                      if (amount != null && amount > 0) {
                        setDraft((current) => ({
                          ...current,
                          amount: formatLoyaltyAmount(amount),
                        }));
                      }
                    }}
                    placeholder="2.000"
                    aria-invalid={invalid("amount")}
                    aria-describedby={invalid("amount") ? errorId : undefined}
                    className={`w-24 text-center ${blankClass(invalid("amount"))}`}
                  />{" "}
                  <select
                    value={draft.currency}
                    onChange={(event) =>
                      change({
                        currency: event.target.value as LoyaltyCurrency,
                      })
                    }
                    aria-label="Valuta"
                    className={blankClass(false)}
                  >
                    {CURRENCIES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </span>{" "}
                klijent dobija 1 pečat. Kad skupi{" "}
                <span className="inline-flex items-center gap-1.5 align-middle whitespace-nowrap">
                  <button
                    type="button"
                    aria-label="Manje pečata"
                    disabled={draft.goal <= 1}
                    onClick={() => change({ goal: draft.goal - 1 })}
                    className={stepButtonClass}
                  >
                    −
                  </button>
                  <span
                    aria-live="polite"
                    className="min-w-7 text-center font-semibold tabular-nums"
                  >
                    {draft.goal}
                  </span>
                  <button
                    type="button"
                    aria-label="Više pečata"
                    disabled={draft.goal >= LOYALTY_MAX_GOAL}
                    onClick={() => change({ goal: draft.goal + 1 })}
                    className={stepButtonClass}
                  >
                    +
                  </button>
                </span>{" "}
                {stampsWord(draft.goal)},{" "}
                <label htmlFor={rewardId}>dobija</label>
              </div>
              <input
                id={rewardId}
                type="text"
                value={draft.reward}
                maxLength={LOYALTY_MAX_REWARD}
                onChange={(event) => change({ reward: event.target.value })}
                placeholder="upišite nagradu"
                aria-invalid={invalid("reward")}
                aria-describedby={invalid("reward") ? errorId : undefined}
                className={`mt-1 w-full ${blankClass(invalid("reward"))}`}
              />
              {fieldMessage("amount")}
              {fieldMessage("reward")}
              <div
                role="group"
                aria-label="Predlozi za nagradu"
                className="mt-3 flex flex-wrap gap-2"
              >
                {REWARD_IDEAS.map((idea) => {
                  const picked = draft.reward.trim() === idea;
                  return (
                    <button
                      key={idea}
                      type="button"
                      aria-pressed={picked}
                      onClick={() => change({ reward: idea })}
                      className={`rounded-full border px-3 py-1.5 text-[13px] transition ${
                        picked
                          ? "border-accent bg-accent-muted/20 text-foreground"
                          : "border-accent-muted/40 text-muted hover:bg-accent-muted/20 hover:text-foreground"
                      }`}
                    >
                      {idea}
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-muted">
                Računaju se termini na koje je klijent došao i usluge sa cenom
                u {draft.currency}.
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs text-muted">
                Ovo klijent vidi kad pri zakazivanju otvori program
              </p>
              <LoyaltyCard
                settings={next}
                className="rounded-2xl border border-accent-muted/30 bg-background p-4"
              />
            </div>

            <FoldedPart
              title="Trajanje"
              summary={loyaltyPeriodLabel(draft)}
              open={periodOpen}
              onToggle={() => setPeriodOpen((open) => !open)}
            >
              <div className="grid grid-cols-2 gap-2">
                <label className="grid min-w-0 gap-1 text-sm">
                  <span className="text-muted">Važi od</span>
                  <input
                    type="date"
                    value={draft.startsOn}
                    onChange={(event) =>
                      change({ startsOn: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <label className="grid min-w-0 gap-1 text-sm">
                  <span className="text-muted">Važi do</span>
                  <input
                    type="date"
                    value={draft.endsOn}
                    min={draft.startsOn || undefined}
                    onChange={(event) => change({ endsOn: event.target.value })}
                    aria-invalid={invalid("period")}
                    aria-describedby={invalid("period") ? errorId : undefined}
                    className={inputClass}
                  />
                </label>
              </div>
              {fieldMessage("period")}
              {!draft.startsOn ? (
                <p className="mt-2 text-[13px]">
                  Bez datuma početka računaju se i svi raniji termini, pa neki
                  klijenti mogu odmah imati nagradu.
                </p>
              ) : null}
              <p className="mt-2 text-xs text-muted">
                Prazno „Važi do“ znači da program traje dok ga ne isključite.
              </p>
            </FoldedPart>

            <FoldedPart
              title="Kako se prikazuje na sajtu"
              summary={
                writtenTitle && writtenText
                  ? "Vaš naslov i tekst"
                  : writtenTitle
                    ? "Samo naslov"
                    : writtenText
                      ? "Samo tekst"
                      : "Bez naslova i teksta"
              }
              open={wordsOpen}
              onToggle={() => setWordsOpen((open) => !open)}
            >
              <div className="grid gap-3">
                <label className="grid gap-1 text-sm">
                  <span className="text-muted">Naslov</span>
                  <input
                    type="text"
                    value={draft.title}
                    maxLength={LOYALTY_MAX_TITLE}
                    onChange={(event) => change({ title: event.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="text-muted">Tekst</span>
                  <textarea
                    value={draft.text}
                    rows={4}
                    maxLength={LOYALTY_MAX_TEXT}
                    onChange={(event) => change({ text: event.target.value })}
                    className={`${inputClass} resize-y`}
                  />
                </label>
                <p className="text-xs text-muted">
                  Što ostavite prazno, ne prikazuje se.
                </p>
              </div>
            </FoldedPart>
          </div>
        ) : null}

        {error && !unsaved ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </section>

      {unsaved ? (
        <UnsavedBar
          message={
            saved.enabled
              ? "Imate nesačuvane izmene"
              : "Program se uključuje kad sačuvate"
          }
          error={fieldError?.message || error}
        >
          <button
            type="button"
            onClick={discard}
            className={unsavedBarGhostButton}
          >
            Odustani
          </button>
          <SaveButton onClick={handleSave} className={unsavedBarPrimaryButton} />
        </UnsavedBar>
      ) : null}

      {confirming === "off" ? (
        <ConfirmDialog
          title="Da li ste sigurni da želite da ugasite program lojalnosti?"
          description="Klijenti neće videti program ni svoje pečate dok ga ne uključite ponovo. Podešavanja ostaju sačuvana."
          confirmLabel="Ugasi program"
          onConfirm={async () => {
            await commit({ ...saved, enabled: false });
            setConfirming(null);
          }}
          onCancel={() => setConfirming(null)}
        />
      ) : null}
      {confirming === "recount" ? (
        <ConfirmDialog
          title="Promeniti pravila za sve klijente?"
          description="Pečati svih klijenata biće ponovo izračunati po novim pravilima. Nekome se broj može smanjiti ili povećati."
          confirmLabel="Sačuvaj i preračunaj"
          onConfirm={async () => {
            await commit(next);
            setConfirming(null);
          }}
          onCancel={() => setConfirming(null)}
        />
      ) : null}
    </div>
  );
}
