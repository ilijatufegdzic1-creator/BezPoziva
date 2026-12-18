"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import {
  type SiteAdminData,
  deletePromo,
  savePromo,
  setPromoPaused,
  uploadPromoImage,
} from "@/app/admin/actions/site";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { onIdle } from "@/lib/idle";

// The editor opens on a tap: loaded on its own, once the page is idle.
const loadPromoEditor = () =>
  import("./PromoEditor").then((mod) => mod.PromoEditor);
const PromoEditor = dynamic(loadPromoEditor);
import { PromoOverview } from "./PromoOverview";
import {
  clearStoredPromoDraft,
  readStoredPromoDraft,
  useStoredPromoDraft,
  writeStoredPromoDraft,
} from "./promo-draft-store";
import {
  type PromoAppearance,
  type PromoDraft,
  type PromoStep,
  draftFromSaved,
  parsePromoStep,
  parseStoredDraft,
  sameDraft,
  savedPromoFrom,
} from "./promo-model";

/** The editor is this page with `?korak=1..4`; without it, the overview. */
const STEP_PARAM = "korak";

const ACTION_FAILED = "Nije uspelo. Proverite vezu i pokušajte ponovo.";

export function PromoPage({
  initial = null,
  loadError = "",
  today,
}: {
  initial?: SiteAdminData | null;
  loadError?: string;
  /** Today's date in the salon, as a date key. */
  today: string;
}) {
  const pathname = usePathname();
  const step = parsePromoStep(useSearchParams().get(STEP_PARAM));
  const services = useMemo(() => initial?.services ?? [], [initial]);
  const isOwner = initial?.isOwner ?? false;

  const [saved, setSaved] = useState(() =>
    savedPromoFrom(initial?.appearance),
  );
  // Fixed while the editor is open: an image upload stores a promotion at
  // once, and the title should not change under the person's hands.
  const [startedNew, setStartedNew] = useState(
    () => !(initial?.appearance.hasPromo ?? false),
  );
  const [notice, setNotice] = useState<{
    text: string;
    failed: boolean;
  } | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  const storedText = useStoredPromoDraft();
  const baseline = useMemo(
    () => draftFromSaved(saved, services),
    [saved, services],
  );
  const stored = useMemo(
    () => parseStoredDraft(storedText, services),
    [storedText, services],
  );
  const draft = stored ?? baseline;
  const hasDraft = stored !== null && !sameDraft(stored, baseline);
  const editing = step !== null && initial !== null;

  useEffect(() => onIdle(() => void loadPromoEditor().catch(() => {})), []);

  // Closing the tab is the one way out that loses the draft for good.
  useEffect(() => {
    if (!editing || !hasDraft) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [editing, hasDraft]);

  // Each step is its own history entry, so the phone's back button goes one
  // step back and, from the first step, to the overview. The draft stays.
  const showStep = (next: PromoStep) => {
    if (next === step) return;
    window.history.pushState(null, "", `${pathname}?${STEP_PARAM}=${next}`);
    window.scrollTo(0, 0);
  };

  const showOverview = () => {
    window.history.replaceState(null, "", pathname);
    window.scrollTo(0, 0);
  };

  const openEditor = () => {
    setNotice(null);
    setStartedNew(!saved.hasContent);
    showStep(1);
  };

  const updateDraft = (recipe: (current: PromoDraft) => PromoDraft) => {
    const current =
      parseStoredDraft(readStoredPromoDraft(), services) ?? baseline;
    const next = recipe(current);
    if (JSON.stringify(next) === JSON.stringify(baseline)) {
      clearStoredPromoDraft();
    } else {
      writeStoredPromoDraft(JSON.stringify(next));
    }
  };

  const discardDraft = () => {
    clearStoredPromoDraft();
    setConfirmingDiscard(false);
    if (step !== null) showOverview();
  };

  const closeEditor = () => {
    if (hasDraft) {
      setConfirmingDiscard(true);
      return;
    }
    clearStoredPromoDraft();
    showOverview();
  };

  const adopt = (appearance: PromoAppearance) => {
    // The stored promotion first: for a moment the draft would otherwise be
    // shown against the old one.
    flushSync(() => setSaved(savedPromoFrom(appearance)));
    clearStoredPromoDraft();
    setStartedNew(!appearance.hasPromo);
  };

  const handleSave = async () => {
    try {
      const result = await savePromo({
        text: draft.text,
        expiresOn: draft.expiresOn,
        deals: draft.deals.map((deal) => ({
          serviceId: deal.serviceId,
          amount: deal.amount,
          weekdays: deal.weekdays,
        })),
      });
      if (!result.ok) return result.error;
      adopt(result.appearance);
      setNotice({ text: "Promocija je sačuvana.", failed: false });
      showOverview();
      return null;
    } catch {
      return ACTION_FAILED;
    }
  };

  const handleDelete = async () => {
    try {
      const result = await deletePromo();
      if (!result.ok) {
        setNotice({ text: result.error, failed: true });
        return;
      }
      adopt(result.appearance);
      setNotice({ text: "Promocija je obrisana.", failed: false });
    } catch {
      setNotice({ text: ACTION_FAILED, failed: true });
    }
  };

  const handlePausedChange = async (paused: boolean) => {
    // The switch moves at once; a refusal moves it back.
    setSaved((current) => ({ ...current, paused }));
    try {
      const result = await setPromoPaused(paused);
      if (!result.ok) {
        setSaved((current) => ({ ...current, paused: !paused }));
        setNotice({ text: result.error, failed: true });
        return;
      }
      setNotice(null);
    } catch {
      setSaved((current) => ({ ...current, paused: !paused }));
      setNotice({ text: ACTION_FAILED, failed: true });
    }
  };

  const handleUpload = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    try {
      const result = await uploadPromoImage(formData);
      if (!result.ok) return result.error;
      setSaved((current) => ({
        ...current,
        imageUrl: result.appearance.promoUrl,
        hasContent: result.appearance.hasPromo,
      }));
      return null;
    } catch {
      return "Slika nije sačuvana. Proverite vezu ili probajte manju sliku.";
    }
  };

  const discardDialog = confirmingDiscard ? (
    <ConfirmDialog
      title="Odbaciti izmene?"
      description="Izmene koje niste sačuvali biće izgubljene. Promocija ostaje kakva je bila."
      confirmLabel="Odbaci izmene"
      cancelLabel="Nastavi izmenu"
      onConfirm={discardDraft}
      onCancel={() => setConfirmingDiscard(false)}
    />
  ) : null;

  if (editing) {
    return (
      <AdminPageFrame>
        <PromoEditor
          isNew={startedNew}
          step={step}
          draft={draft}
          services={services}
          imageUrl={saved.imageUrl}
          today={today}
          onChange={updateDraft}
          onStep={showStep}
          onClose={closeEditor}
          onSave={handleSave}
          onUpload={handleUpload}
        />
        {discardDialog}
      </AdminPageFrame>
    );
  }

  return (
    <AdminPageFrame
      title="Promocije"
      subtitle={
        <>
          <span>Ponuda koju klijenti vide na sajtu</span>
          {initial && !isOwner ? (
            <span className="mt-2 block text-accent-text">
              Slobodno radite izmene demo sajta :)
            </span>
          ) : null}
        </>
      }
    >
      {loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger-tint p-4 text-sm"
        >
          {loadError}
        </p>
      ) : null}
      {notice ? (
        <p
          key={notice.text}
          role={notice.failed ? "alert" : "status"}
          className={`settle-in mb-4 max-w-2xl rounded-xl border p-4 text-sm ${
            notice.failed
              ? "border-danger/30 bg-danger-tint"
              : "border-success/30 bg-success-tint"
          }`}
        >
          {notice.text}
        </p>
      ) : null}
      {initial ? (
        <PromoOverview
          saved={saved}
          services={services}
          today={today}
          hasDraft={hasDraft}
          onEdit={openEditor}
          onDiscardDraft={() => setConfirmingDiscard(true)}
          onDelete={handleDelete}
          onPausedChange={(paused) => void handlePausedChange(paused)}
        />
      ) : null}
      {discardDialog}
    </AdminPageFrame>
  );
}
