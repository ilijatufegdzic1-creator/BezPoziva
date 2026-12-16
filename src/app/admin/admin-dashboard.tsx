"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { loginAdmin } from "@/app/admin/actions/session";

type AdminDashboardProps = {
  initialSession: {
    authenticated: boolean;
    isOwner: boolean;
    isDemo: boolean;
    demoPassword: string;
  };
  loadError?: string;
};

export function AdminDashboard({
  initialSession,
  loadError = "",
}: AdminDashboardProps) {
  const router = useRouter();
  const [adminPass, setAdminPass] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [message, setMessage] = useState(loadError);

  const handleLogin = async () => {
    setLoggingIn(true);
    setMessage("");
    try {
      const result = await loginAdmin(adminPass);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setAdminPass("");
      router.replace("/admin/termini");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Greška pri učitavanju.",
      );
    } finally {
      setLoggingIn(false);
    }
  };

  // Authenticated users are redirected by the server page; keep a quiet fallback.
  if (initialSession.authenticated) {
    return null;
  }

  return (
    <div
      className="flex min-h-dvh items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-md rounded-3xl border border-accent-muted/30 bg-surface/95 p-6 shadow-[0_20px_60px_-28px_rgba(0,0,0,0.55)] backdrop-blur-sm sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="font-display text-3xl font-semibold tracking-wide text-foreground">
            Admin login
          </h1>
          <p className="mt-2 text-sm text-muted">
            Unesite lozinku da otvorite kontrolni panel.
          </p>
        </div>

        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!loggingIn) void handleLogin();
          }}
        >
          <label className="grid gap-1.5 text-sm text-muted">
            Lozinka
            <input
              type="password"
              value={adminPass}
              autoComplete="current-password"
              autoFocus
              onChange={(event) => setAdminPass(event.target.value)}
              placeholder={initialSession.demoPassword}
              disabled={loggingIn}
              className="w-full rounded-xl border border-accent-muted/30 bg-background px-3 py-3 text-base text-foreground outline-none transition placeholder:text-muted/60 focus:border-accent disabled:opacity-60"
            />
          </label>

          <button
            type="submit"
            disabled={loggingIn || !adminPass.trim()}
            className="mt-1 flex w-full items-center justify-center rounded-full bg-accent px-6 py-3.5 font-medium text-on-accent transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loggingIn ? (
              <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              "Uloguj se"
            )}
          </button>
        </form>

        {loggingIn ? (
          <p className="mt-4 text-center text-sm text-accent-text">
            Učitavanje… Povlače se podaci.
          </p>
        ) : initialSession.isDemo ? (
          <p className="mt-4 text-center text-base font-semibold text-foreground">
            Demo lozinka: {initialSession.demoPassword}
          </p>
        ) : null}

        {message ? (
          <p className="mt-4 rounded-xl border border-danger/30 bg-danger-tint px-3 py-3 text-sm text-danger">
            {message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
