"use client";

import { useState } from "react";
import { saveLoyaltySettings } from "@/app/admin/actions/clients";
import { AccentSwitch } from "@/components/AccentSwitch";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SaveButton } from "@/components/SaveButton";
import { CURRENCIES } from "@/lib/booking";
import {
  type LoyaltyCurrency,
  type LoyaltySettings,
  LOYALTY_MAX_GOAL,
  LOYALTY_DEFAULT_TITLE,
  LOYALTY_MAX_REWARD,
  LOYALTY_MAX_TEXT,
  LOYALTY_MAX_TITLE,
  loyaltyGuestLines,
  loyaltySummaryLines,
} from "@/lib/loyalty";

const inputClass =
  "w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground";

const parseAmount = (value: string) => {
  const compact = value.replace(/\s/g, "");
  if (!compact) return null;
  const normalized = /^\d{1,3}(\.\d{3})+$/.test(compact)
    ? compact.replaceAll(".", "")
    : compact.replace(",", ".");
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : Number.NaN;
};

const amountLabel = (value: number | null) =>
  value == null ? "" : String(value);

export function LoyaltySettingsCard({
  initial,
  onSaved,
}: {
  initial: LoyaltySettings;
  onSaved: (settings: LoyaltySettings) => void;
}) {
  const [saved, setSaved] = useState(initial);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [startsOn, setStartsOn] = useState(initial.startsOn);
  const [endsOn, setEndsOn] = useState(initial.endsOn);
  const [amount, setAmount] = useState(amountLabel(initial.moneyPerPoint));
  const [currency, setCurrency] = useState<LoyaltyCurrency>(initial.currency);
  const [goal, setGoal] = useState(
    initial.pointsGoal == null ? "" : String(initial.pointsGoal),
  );
  const [reward, setReward] = useState(initial.reward);
  const [title, setTitle] = useState(initial.title);
  const [text, setText] = useState(initial.text);
  const [editing, setEditing] = useState(!initial.enabled);
  const [error, setError] = useState("");
  const [confirmingOff, setConfirmingOff] = useState(false);

  const resetFields = (settings: LoyaltySettings) => {
    setStartsOn(settings.startsOn);
    setEndsOn(settings.endsOn);
    setAmount(amountLabel(settings.moneyPerPoint));
    setCurrency(settings.currency);
    setGoal(settings.pointsGoal == null ? "" : String(settings.pointsGoal));
    setReward(settings.reward);
    setTitle(settings.title);
    setText(settings.text);
  };

  const commit = async (next: LoyaltySettings) => {
    const result = await saveLoyaltySettings(next);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setError("");
    setSaved(result.settings);
    setEnabled(result.settings.enabled);
    resetFields(result.settings);
    setEditing(!result.settings.enabled);
    onSaved(result.settings);
    return true;
  };

  const handleSave = async () => {
    const moneyPerPoint = parseAmount(amount);
    if (Number.isNaN(moneyPerPoint)) {
      setError("Neispravan iznos za 1 poen.");
      return false;
    }
    return commit({
      enabled: true,
      startsOn,
      endsOn,
      moneyPerPoint,
      currency,
      pointsGoal: goal.trim() ? Number(goal) : null,
      reward,
      title,
      text,
    });
  };

  const draftAmount = parseAmount(amount);
  const draftGoal = Number(goal);
  const textPlaceholder = loyaltyGuestLines({
    ...saved,
    startsOn,
    endsOn,
    moneyPerPoint:
      draftAmount != null && draftAmount > 0 ? draftAmount : null,
    currency,
    pointsGoal: Number.isInteger(draftGoal) && draftGoal > 0 ? draftGoal : null,
    reward: reward.trim(),
  }).join("\n");

  const handleToggle = (next: boolean) => {
    setError("");
    if (next) {
      setEnabled(true);
      if (!saved.enabled) setEditing(true);
      return;
    }
    if (saved.enabled) {
      setConfirmingOff(true);
      return;
    }
    setEnabled(false);
  };

  const confirmDisable = async () => {
    await commit({ ...saved, enabled: false });
    setConfirmingOff(false);
  };

  const toggleEditing = () => {
    if (editing) resetFields(saved);
    setError("");
    setEditing((open) => !open);
  };

  const active = enabled && saved.enabled;
  const showForm = enabled && editing;

  return (
    <section className="rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">Program lojalnosti</h2>
          {active && !editing ? (
            <div className="mt-1 space-y-0.5 text-sm text-muted">
              {loyaltySummaryLines(saved).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          ) : null}
          {!enabled ? (
            <p className="mt-1 text-sm text-muted">
              Isključen. Kad ga uključite, klijent posle određenog broja
              dolazaka dobija nagradu koju sami odredite.
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {active ? (
            <button
              type="button"
              onClick={toggleEditing}
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
            >
              {editing ? "Zatvori" : "Izmeni"}
            </button>
          ) : null}
          <AccentSwitch
            checked={enabled}
            onChange={handleToggle}
            label="Program lojalnosti"
          />
        </div>
      </div>

      {showForm ? (
        <div className="mt-4 grid gap-3 border-t border-accent-muted/20 pt-4">
          <div className="grid grid-cols-2 gap-2">
            <label className="grid min-w-0 gap-1 text-sm">
              <span className="text-muted">Važi od</span>
              <input
                type="date"
                value={startsOn}
                onChange={(event) => setStartsOn(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="grid min-w-0 gap-1 text-sm">
              <span className="text-muted">Važi do</span>
              <input
                type="date"
                value={endsOn}
                min={startsOn || undefined}
                onChange={(event) => setEndsOn(event.target.value)}
                className={inputClass}
              />
            </label>
          </div>
          <p className="-mt-1 text-xs text-muted">
            Prazno „Važi do“ znači da program traje dok ga ne isključite.
          </p>

          <label className="grid gap-1 text-sm">
            <span className="text-muted">Potrošeno za 1 poen</span>
            <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="2.000"
                className={inputClass}
              />
              <select
                value={currency}
                onChange={(event) =>
                  setCurrency(event.target.value as LoyaltyCurrency)
                }
                aria-label="Valuta"
                className={inputClass}
              >
                {CURRENCIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-xs text-muted">
              Računaju se samo usluge sa cenom u {currency}.
            </span>
          </label>

          <label className="grid gap-1 text-sm">
            <span className="text-muted">Poena do nagrade</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={LOYALTY_MAX_GOAL}
              step={1}
              value={goal}
              onChange={(event) =>
                setGoal(event.target.value.replace(/\D/g, "").slice(0, 2))
              }
              placeholder="10"
              className={inputClass}
            />
          </label>

          <label className="grid gap-1 text-sm">
            <span className="text-muted">Nagrada</span>
            <input
              type="text"
              value={reward}
              maxLength={LOYALTY_MAX_REWARD}
              onChange={(event) => setReward(event.target.value)}
              placeholder="Opišite nagradu"
              className={inputClass}
            />
          </label>

          <div className="grid gap-3 border-t border-accent-muted/20 pt-3">
            <p className="text-xs text-muted">
              Tekst koji klijenti vide pri izboru usluge. Ostavite prazno za
              automatski tekst.
            </p>
            <label className="grid gap-1 text-sm">
              <span className="text-muted">Naslov</span>
              <input
                type="text"
                value={title}
                maxLength={LOYALTY_MAX_TITLE}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={LOYALTY_DEFAULT_TITLE}
                className={inputClass}
              />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-muted">Tekst</span>
              <textarea
                value={text}
                rows={5}
                maxLength={LOYALTY_MAX_TEXT}
                onChange={(event) => setText(event.target.value)}
                placeholder={textPlaceholder}
                className={`${inputClass} resize-y`}
              />
            </label>
          </div>

          {!saved.enabled ? (
            <p className="text-xs text-muted">
              Program je aktivan tek kada sačuvate podešavanja.
            </p>
          ) : null}

          <SaveButton
            onClick={handleSave}
            className="w-fit rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
          />
        </div>
      ) : null}

      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}

      {confirmingOff ? (
        <ConfirmDialog
          title="Da li ste sigurni da želite da ugasite program lojalnosti?"
          description="Klijenti neće skupljati nove poene dok program ne uključite ponovo. Postojeći poeni i podešavanja ostaju sačuvani."
          confirmLabel="Ugasi program"
          onConfirm={confirmDisable}
          onCancel={() => setConfirmingOff(false)}
        />
      ) : null}
    </section>
  );
}
