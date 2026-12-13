"use client";

import { useState } from "react";
import { updateAllowMultiService } from "@/app/admin/actions/settings";
import { SaveButton } from "@/components/SaveButton";

export function AllowMultiServiceCard({
  allowMultiService,
  onAllowMultiServiceChange,
  onMessage,
}: {
  allowMultiService: boolean;
  onAllowMultiServiceChange: (value: boolean) => void;
  onMessage: (message: string) => void;
}) {
  const [draft, setDraft] = useState(allowMultiService);
  const [editing, setEditing] = useState(false);

  const handleSave = async () => {
    const result = await updateAllowMultiService(draft);
    if (!result.ok) {
      onMessage(result.error);
      return false;
    }
    onAllowMultiServiceChange(result.appearance.allowMultiService);
    setDraft(result.appearance.allowMultiService);
    setEditing(false);
    onMessage("");
    return true;
  };

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          <span className="text-muted">
            Broj usluga koji jedan klijent može da izabere:{" "}
          </span>
          {allowMultiService ? "Više usluga odjednom" : "Samo jedna usluga"}
        </p>
        <button
          type="button"
          onClick={() => {
            if (editing) {
              setDraft(allowMultiService);
              setEditing(false);
              return;
            }
            setDraft(allowMultiService);
            setEditing(true);
          }}
          className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
        >
          {editing ? "Zatvori" : "Izmeni"}
        </button>
      </div>
      {editing ? (
        <div className="mt-3 grid gap-3 rounded-xl border border-accent-muted/20 bg-background p-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDraft(true)}
              className={`rounded-full border px-4 py-2 text-sm transition ${
                draft
                  ? "border-accent bg-accent text-on-accent"
                  : "border-accent-muted/30 bg-surface text-muted hover:border-accent hover:text-accent-text"
              }`}
            >
              Više usluga odjednom
            </button>
            <button
              type="button"
              onClick={() => setDraft(false)}
              className={`rounded-full border px-4 py-2 text-sm transition ${
                !draft
                  ? "border-accent bg-accent text-on-accent"
                  : "border-accent-muted/30 bg-surface text-muted hover:border-accent hover:text-accent-text"
              }`}
            >
              Samo jedna usluga
            </button>
          </div>
          <p className="text-sm text-muted">
            Klijent na sajtu može da spoji više tretmana u jedan termin, ili da
            bira samo jedan.
          </p>
          <SaveButton
            onClick={() => handleSave()}
            className="w-fit rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
          />
        </div>
      ) : null}
    </div>
  );
}
