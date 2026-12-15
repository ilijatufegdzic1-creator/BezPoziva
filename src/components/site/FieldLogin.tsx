"use client";

import { useState } from "react";
import { ButtonSpinner } from "@/components/BusyButton";
import { useRouter } from "next/navigation";
import { loginField } from "@/app/teren/actions/visits";

export function FieldLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    const result = await loginField(password);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-16">
      <h1 className="font-display text-3xl font-bold">Teren</h1>
      <div className="mt-6 flex flex-col gap-3">
        <input
          type="password"
          name="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void submit();
          }}
          placeholder="Šifra"
          aria-label="Šifra"
          disabled={busy}
          autoComplete="current-password"
          className="rounded-xl border border-accent-muted/30 bg-background p-3 disabled:opacity-60"
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy}
          className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover disabled:opacity-60"
        >
          {busy ? <ButtonSpinner /> : "Uloguj se"}
        </button>
        {error ? <p className="text-sm text-accent">{error}</p> : null}
      </div>
    </main>
  );
}
