"use client";

import { RouteError } from "@/components/RouteError";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteError
      message={error.message || "Greška pri učitavanju."}
      onRetry={reset}
    />
  );
}
