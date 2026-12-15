"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { logoutField } from "@/app/teren/actions/visits";
import { ButtonSpinner } from "@/components/BusyButton";

export function FieldLogout() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await logoutField();
        router.replace("/teren");
        router.refresh();
      }}
      className="inline-flex items-center gap-2 text-sm text-muted transition hover:text-accent disabled:opacity-60"
    >
      {busy ? <ButtonSpinner /> : "Odjavi se"}
    </button>
  );
}
