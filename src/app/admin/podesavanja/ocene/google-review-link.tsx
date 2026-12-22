"use client";

import { useState } from "react";
import { updateGoogleReviewLink } from "@/app/admin/actions/settings";
import { SaveButton } from "@/components/SaveButton";

/** The salon's Google page, offered to a client right after the rating. */
export function GoogleReviewLink({ initial }: { initial: string }) {
  const [link, setLink] = useState(initial);
  const [error, setError] = useState("");

  const save = async () => {
    const result = await updateGoogleReviewLink(link);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setLink(result.googleReviewUrl);
    setError("");
    return true;
  };

  return (
    <section className="grid max-w-xl gap-3 rounded-xl border border-accent-muted/25 bg-surface p-4 sm:p-5">
      <div>
        <h2 className="font-semibold">Recenzije na Google-u</h2>
        <p className="mt-1 text-sm text-muted">
          Kad pošalje ocenu, klijent dobija i dugme „Ocenite nas na Google-u“.
          Vide ga svi koji ocene, jer Google ne dozvoljava da se pozivaju samo
          zadovoljni.
        </p>
      </div>
      <label className="grid gap-1 text-sm">
        <span className="text-muted">Link za recenziju</span>
        <input
          type="url"
          inputMode="url"
          value={link}
          onChange={(event) => setLink(event.target.value)}
          placeholder="https://g.page/r/…/review"
          autoCapitalize="none"
          spellCheck={false}
          className="rounded-xl border border-accent-muted/30 bg-background p-3"
        />
      </label>
      <p className="text-sm text-muted">
        Link je na Vašem Google profilu, pod „Zatražite recenzije“. Prazno
        polje sakriva dugme.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <SaveButton
        onClick={() => save()}
        className="w-fit rounded-full bg-accent px-6 py-2.5 font-medium text-on-accent transition hover:bg-accent-hover"
      />
    </section>
  );
}
