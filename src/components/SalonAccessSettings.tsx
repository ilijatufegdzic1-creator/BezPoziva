"use client";

import { useState } from "react";
import { changeSalonPassword } from "@/app/admin/actions/settings";
import { ButtonSpinner } from "@/components/BusyButton";

const inputClass =
  "rounded-xl border border-accent-muted/30 bg-background p-3";

/** Password and Telegram of a client's salon, on the admin settings page. */
export function SalonAccessSettings({
  access,
}: {
  access: { telegramChats: number; telegramUrl: string };
}) {
  const [editing, setEditing] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const submit = async () => {
    if (next !== repeat) {
      setError("Nova lozinka i ponovljena lozinka nisu iste.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await changeSalonPassword(current, next);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setCurrent("");
      setNext("");
      setRepeat("");
      setEditing(false);
      setSaved(true);
    } catch {
      setError("Lozinka nije promenjena. Pokušajte ponovo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Pristup i obaveštenja</h2>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">Lozinka za admin</p>
          <p className="text-sm text-muted">
            {saved
              ? "Lozinka je promenjena. Od sledeće prijave važi nova."
              : "Lozinka kojom se prijavljujete na ovu stranicu."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing((open) => !open);
            setError("");
            setSaved(false);
          }}
          className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
        >
          {editing ? "Zatvori" : "Promeni"}
        </button>
      </div>

      {editing ? (
        <form
          className="mt-3 grid gap-3 rounded-xl border border-accent-muted/20 bg-background p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) void submit();
          }}
        >
          <label className="grid gap-1 text-sm">
            <span className="text-muted">Trenutna lozinka</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-muted">Nova lozinka (najmanje 8 znakova)</span>
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={next}
              onChange={(event) => setNext(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-muted">Ponovite novu lozinku</span>
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={repeat}
              onChange={(event) => setRepeat(event.target.value)}
              className={inputClass}
            />
          </label>
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-fit items-center gap-2 rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover disabled:opacity-60"
          >
            {busy ? <ButtonSpinner /> : null}
            Sačuvaj lozinku
          </button>
        </form>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-accent-muted/20 pt-4">
        <div>
          <p className="font-medium">Telegram obaveštenja</p>
          <p className="text-sm text-muted">
            {access.telegramChats > 0
              ? `Povezano (${access.telegramChats}). Nove rezervacije i večernji pregled stižu na Telegram.`
              : "Nije povezano. Povežite telefon da Vam nove rezervacije stižu odmah."}
          </p>
        </div>
        {access.telegramUrl ? (
          <a
            href={access.telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
          >
            {access.telegramChats > 0 ? "Poveži još jedan telefon" : "Poveži Telegram"}
          </a>
        ) : null}
      </div>
    </div>
  );
}
