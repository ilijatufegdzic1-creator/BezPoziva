"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { errorText } from "@/lib/error-text";

type Result = { ok: true } | { ok: false; error: string };

/**
 * Runs an owner-panel server action: tracks "busy", shows its error, and
 * re-reads the page's data when it succeeds.
 */
export const useAction = () => {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = useCallback(
    async <T extends Result>(
      action: () => Promise<T>,
      onOk?: (result: Extract<T, { ok: true }>) => void,
    ) => {
      setBusy(true);
      setError("");
      try {
        const result = await action();
        if (!result.ok) {
          setError(result.error);
          return false;
        }
        onOk?.(result as Extract<T, { ok: true }>);
        router.refresh();
        return true;
      } catch (caught) {
        setError(
          errorText(caught, "Nešto nije uspelo."),
        );
        return false;
      } finally {
        setBusy(false);
      }
    },
    [router],
  );

  return { busy, error, setError, run };
};
