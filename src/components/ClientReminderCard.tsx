"use client";

import { useState } from "react";
import { updateClientReminder } from "@/app/admin/actions/settings";
import { SaveButton } from "@/components/SaveButton";
import {
  CLIENT_REMINDER_OPTIONS,
  type ClientReminder,
  clientReminderLabel,
} from "@/lib/client-reminder";

/** Settings card: when clients get an email reminder before their appointment. */
export function ClientReminderCard({
  initial,
  onMessage,
}: {
  initial: ClientReminder;
  onMessage: (message: string) => void;
}) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(false);

  const handleSave = async () => {
    const result = await updateClientReminder(draft);
    if (!result.ok) {
      onMessage(result.error);
      return false;
    }
    setSaved(result.clientReminder);
    setDraft(result.clientReminder);
    setEditing(false);
    onMessage("");
    return true;
  };

  return (
    <div className="rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Podsetnik klijentima</h2>
        <button
          type="button"
          onClick={() => {
            setDraft(saved);
            setEditing((open) => !open);
          }}
          className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
        >
          {editing ? "Zatvori" : "Izmeni"}
        </button>
      </div>

      {!editing ? (
        <p className="mt-2 text-sm text-muted">
          {saved === "off"
            ? "Klijenti ne dobijaju podsetnik pred termin."
            : `Klijent dobija podsetnik emailom ${clientReminderLabel(saved)}.`}
        </p>
      ) : (
        <div className="mt-3 grid gap-3 rounded-xl border border-accent-muted/20 bg-background p-4">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Podsetnik klijentima">
            {CLIENT_REMINDER_OPTIONS.map((option) => {
              const selected = draft === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDraft(option.value)}
                  className={`rounded-full border px-4 py-2 text-sm transition ${
                    selected
                      ? "border-accent bg-accent text-on-accent"
                      : "border-accent-muted/30 bg-surface text-muted hover:border-accent hover:text-accent-text"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-muted">
            Podsetnik stiže emailom za potvrđene termine, sa linkom preko kog
            klijent može da otkaže ili zatraži drugi termin. Ako termin
            potvrdite kasnije od izabranog vremena, podsetnik se ne šalje.
          </p>
          <SaveButton
            onClick={() => handleSave()}
            className="w-fit rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
          />
        </div>
      )}
    </div>
  );
}
