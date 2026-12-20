"use client";

import { useState } from "react";
import {
  createEmployeeAccess,
  revokeEmployeeAccess,
  type EmployeeAccess,
} from "@/app/admin/actions/employees";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { PendingLink } from "@/components/PendingLink";

const buttonClass =
  "rounded-lg border border-accent-muted/40 px-3 py-1.5 text-sm transition hover:bg-accent-muted/20 disabled:opacity-50";

/**
 * The employee's way into their own page: a personal link the owner makes,
 * sends over, and can take away. Opening it is all the signing in there is.
 */
export function EmployeeAccessCard({
  employeeId,
  name,
  initial,
}: {
  employeeId: string;
  name: string;
  initial: EmployeeAccess | null;
}) {
  const [access, setAccess] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  const create = async () => {
    setBusy(true);
    setError("");
    const result = await createEmployeeAccess(employeeId);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setAccess(result.access);
    setNote("Link je napravljen. Pošaljite ga samo ovoj osobi.");
  };

  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setNote("Link je kopiran.");
    } catch {
      setNote("Kopiranje nije uspelo. Označite link i kopirajte ga ručno.");
    }
  };

  const share = async (link: string) => {
    if (typeof navigator.share !== "function") {
      await copy(link);
      return;
    }
    try {
      await navigator.share({
        title: "Tvoj raspored",
        text: `${name}, ovo je tvoj link za raspored. Ne prosleđuj ga dalje.`,
        url: link,
      });
    } catch {
      // Closing the share sheet is not an error.
    }
  };

  const revoke = async () => {
    const result = await revokeEmployeeAccess(employeeId);
    setConfirmRevoke(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setAccess(null);
    setNote("Link je poništen i više ne radi.");
  };

  return (
    <section className="rounded-xl border border-accent-muted/25 bg-surface p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-semibold">Pristup</h2>
        <PendingLink
          href="/admin/podesavanja/zaposleni"
          className="shrink-0 rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
        >
          Dozvole
        </PendingLink>
      </div>

      {access ? (
        <>
          <p className="text-sm text-muted">
            Ko otvori ovaj link, ulazi kao {name}, bez lozinke.
          </p>
          <input
            readOnly
            value={access.link}
            aria-label="Lični link"
            onFocus={(event) => event.target.select()}
            className="mt-2 w-full rounded-lg border border-accent-muted/30 bg-background px-3 py-2 text-sm"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClass}
              onClick={() => void copy(access.link)}
            >
              Kopiraj
            </button>
            <button
              type="button"
              className={buttonClass}
              onClick={() => void share(access.link)}
            >
              Pošalji
            </button>
            <button
              type="button"
              className="rounded-lg border border-danger/40 px-3 py-1.5 text-sm text-danger transition hover:bg-danger/10"
              onClick={() => setConfirmRevoke(true)}
            >
              Poništi link
            </button>
          </div>
          <p className="mt-2 text-xs text-muted">
            {access.lastSeen
              ? `Poslednji put otvoreno: ${access.lastSeen}`
              : "Još nije otvoren."}
          </p>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">
            {name} nema svoj link. Sa linkom na telefonu vidi svoje termine, a
            šta još sme birate u dozvolama.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void create()}
            className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover disabled:opacity-50"
          >
            {busy ? "Pravim…" : "Napravi link"}
          </button>
        </>
      )}

      {note ? (
        <p role="status" className="mt-2 text-sm text-accent-text">
          {note}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {confirmRevoke ? (
        <ConfirmCancelModal
          message={`Link za „${name}“ prestaje da radi i telefon na kom je otvoren se odjavljuje. Novi link možete da napravite kad god hoćete.`}
          confirmLabel="Poništi"
          onConfirm={() => revoke()}
          onClose={() => setConfirmRevoke(false)}
        />
      ) : null}
    </section>
  );
}
