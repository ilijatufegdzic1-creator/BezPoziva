"use client";

import { useState } from "react";
import {
  type SiteAdminData,
  restoreGuestDemo,
} from "@/app/admin/actions/site";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { AppearanceSection } from "./AppearanceSection";
import { PromoSection } from "./PromoSection";

export function SitePage({
  initial = null,
  loadError = "",
}: {
  initial?: SiteAdminData | null;
  loadError?: string;
}) {
  const isOwner = initial?.isOwner ?? false;
  const isDemo = initial?.isDemo ?? false;
  const [message, setMessage] = useState(loadError);
  const services = initial?.services ?? [];

  const handleRestoreGuestDemo = async () => {
    const result = await restoreGuestDemo();
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    window.location.reload();
  };

  const subtitle = (
    <>
      <span>Ponuda i izgled javnog sajta.</span>
      {!isOwner ? (
        <span className="mt-2 block text-accent-text">
          Slobodno radite izmene demo sajta, ostaju samo kod Vas :)
        </span>
      ) : isDemo ? (
        <span className="mt-2 block text-xs text-accent-text">Javni default</span>
      ) : null}
    </>
  );

  return (
    <div>
      <AdminPageFrame wide title="Promocije i Izgled" subtitle={subtitle}>
        <div className="grid gap-8">
          <AppearanceSection
            initial={initial?.appearance ?? null}
            onMessage={setMessage}
          />
          <PromoSection
            services={services}
            initial={initial?.appearance ?? null}
            onMessage={setMessage}
          />
        </div>

        {!isOwner ? (
          <div className="mt-8">
            <button
              type="button"
              onClick={() => void handleRestoreGuestDemo()}
              className="rounded-full border border-accent-muted/40 px-4 py-2 text-sm text-muted transition hover:border-accent hover:text-accent-text"
            >
              Vrati original
            </button>
          </div>
        ) : null}

        {message ? (
          <p className="mt-4 rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm text-foreground">
            {message}
          </p>
        ) : null}
      </AdminPageFrame>
    </div>
  );
}
