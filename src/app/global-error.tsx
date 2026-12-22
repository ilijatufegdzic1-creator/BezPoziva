"use client";

import "./globals.css";
import { RouteError } from "@/components/RouteError";

/** The last resort: even the layout around every page could not be made. */
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <html lang="sr" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>Greška</title>
        <RouteError error={error} onRetry={unstable_retry} />
      </body>
    </html>
  );
}
