"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { loginAdmin } from "@/app/admin/actions/session";
import { errorText } from "@/lib/error-text";

type AdminDashboardProps = {
  initialSession: {
    authenticated: boolean;
    isOwner: boolean;
    isDemo: boolean;
    openDemo: boolean;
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
        errorText(error, "Greška pri učitavanju."),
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
            Prijava
          </h1>
          <p className="mt-2 text-sm text-muted">
            Unesite lozinku salona da otvorite admin.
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
              "Prijavi se"
            )}
          </button>
        </form>

        {loggingIn ? (
          <p className="mt-4 text-center text-sm text-accent-text">
            Učitavanje… Povlače se podaci.
          </p>
        ) : initialSession.openDemo ? (
          <p className="mt-4 text-center text-sm text-muted">
            Samo razgledate?{" "}
            {/* A page load, not the router: the way in sets a cookie. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/ulaz/demo"
              className="font-medium text-accent-text underline-offset-2 hover:underline"
            >
              Uđite u demo bez lozinke
            </a>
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
