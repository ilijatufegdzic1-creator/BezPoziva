"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  closeStaffPreview,
  openStaffPreview,
} from "@/app/admin/actions/staff-preview";
import { ADMIN_HOME_HREF } from "@/lib/admin-nav";

/**
 * Above an employee's page the admin opened to see it: whose it is, a way to
 * another employee's, and the way back.
 */
export function PreviewBar({
  employeeId,
  employees,
}: {
  employeeId: string;
  employees: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const show = (id: string) => {
    setError("");
    startTransition(async () => {
      const result = await openStaffPreview(id).catch(() => null);
      if (result?.ok) router.refresh();
      else setError(result?.error ?? "Prikaz nije otvoren. Pokušajte ponovo.");
    });
  };

  const leave = () =>
    startTransition(async () => {
      // The preview runs out by itself, so a failure must not keep anyone here.
      await closeStaffPreview().catch(() => {});
      router.push(ADMIN_HOME_HREF);
    });

  return (
    <div className="border-b border-accent-muted/30 bg-surface text-foreground">
      <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-3 px-4 py-2 text-sm">
        <label className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 text-muted">Kako vidi</span>
          <select
            value={employeeId}
            disabled={pending}
            onChange={(event) => show(event.target.value)}
            className="min-w-0 truncate rounded-lg border border-accent-muted/40 bg-background px-2 py-1.5 text-base disabled:opacity-60"
          >
            {employees.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={leave}
          disabled={pending}
          className="shrink-0 rounded-full border border-accent-muted/40 px-3 py-1.5 transition hover:border-accent disabled:opacity-60"
        >
          Nazad u admin
        </button>
      </div>
      {error ? (
        <p role="alert" className="mx-auto max-w-lg px-4 pb-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
