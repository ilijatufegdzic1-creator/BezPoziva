"use client";

import { useEffect } from "react";
import { tellBrowserError } from "@/lib/browser-errors";

export const ROUTE_ERROR_MESSAGE =
  "Došlo je do greške pri učitavanju. Pokušajte ponovo za koji trenutak.";

/**
 * Shown in place of a part of the page that could not be made. What broke
 * goes to us, never on the screen: visitors cannot do anything with it.
 */
export function RouteError({
  message = ROUTE_ERROR_MESSAGE,
  error,
  onRetry,
}: {
  message?: string;
  error?: Error & { digest?: string };
  onRetry: () => void;
}) {
  useEffect(() => {
    if (error) tellBrowserError(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="text-2xl font-semibold">Nešto nije učitano</h1>
      <p className="mt-3 text-sm text-muted">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-6 rounded-full bg-accent px-6 py-3 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
      >
        Pokušaj ponovo
      </button>
    </main>
  );
}
