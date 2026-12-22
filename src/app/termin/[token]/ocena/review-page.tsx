"use client";

import { useState } from "react";
import { submitReview } from "@/app/termin/actions";
// The type comes straight from its module: re-exported from the actions file
// it is taken for a server action and every action there fails to load.
import type { ReviewView } from "@/lib/appointment-review";
import { DeadEnd } from "@/components/DeadEnd";
import { RatingStars } from "@/components/RatingStars";
import { formatClosedDateLabel, toDateKey } from "@/lib/booking";
import { MAX_REVIEW_COMMENT } from "@/lib/booking-rules";

const RATING_WORD = ["", "Loše", "Slabo", "U redu", "Vrlo dobro", "Odlično"];

export function ReviewPage({
  token,
  initial,
  initialError = "",
  salonName,
  salonPhone,
  googleReviewUrl = "",
}: {
  token: string;
  initial: ReviewView | null;
  initialError?: string;
  salonName: string;
  salonPhone: string;
  googleReviewUrl?: string;
}) {
  const [saved, setSaved] = useState(initial?.rating ?? null);
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!initial) {
    return (
      <DeadEnd
        brand={salonName}
        title="Ocena nije dostupna"
        message={initialError || "Ovaj link za ocenu nije pronađen."}
        homeLabel="Idi na sajt salona"
        phone={salonPhone}
      />
    );
  }

  const submit = async () => {
    if (!rating || saving) return;
    setSaving(true);
    setError("");
    const result = await submitReview(token, rating, comment);
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaved(rating);
  };

  const dateLabel = formatClosedDateLabel(toDateKey(new Date(initial.startTime)));

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-6 py-10 text-foreground">
      <p className="font-display text-sm tracking-[0.25em] text-accent-text">
        {initial.salonName}
      </p>
      <h1 className="mt-3 text-2xl font-semibold">
        {saved ? "Hvala na oceni!" : "Kako je bilo?"}
      </h1>

      <div className="mt-6 rounded-2xl border border-accent-muted/25 bg-surface p-4 text-sm">
        <p className="font-medium">{initial.serviceName}</p>
        <p className="mt-1 text-muted">{dateLabel}</p>
        {initial.staffName ? (
          <p className="mt-1 text-muted">Zaposleni: {initial.staffName}</p>
        ) : null}
      </div>

      {saved ? (
        <div className="mt-6 grid justify-items-center gap-2 rounded-2xl border border-accent-muted/25 bg-surface p-6 text-center">
          <RatingStars value={saved} size="lg" />
          <p className="text-sm text-muted">
            Vaša ocena: {saved} od 5. Vidi je samo salon.
          </p>
          {comment.trim() ? (
            <p className="mt-1 text-sm [overflow-wrap:anywhere]">
              „{comment.trim()}“
            </p>
          ) : null}
          {/* Shown whatever the rating: Google does not allow inviting only
              the clients who were satisfied. */}
          {googleReviewUrl ? (
            <div className="mt-4 grid w-full justify-items-center gap-3 border-t border-accent-muted/20 pt-4">
              <p className="text-sm text-muted">
                Ako želite, podelite utisak i javno.
              </p>
              <a
                href={googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-accent px-5 py-2.5 text-sm font-medium text-accent-text transition hover:bg-accent-tint"
              >
                Ocenite nas na Google-u
              </a>
            </div>
          ) : null}
        </div>
      ) : initial.closedReason ? (
        <p className="mt-4 rounded-xl border border-accent-muted/20 bg-surface p-3 text-sm text-muted">
          {initial.closedReason}
        </p>
      ) : (
        <div className="mt-6 grid gap-4">
          <div className="grid justify-items-center gap-2 rounded-2xl border border-accent-muted/25 bg-surface p-6">
            <p className="text-sm text-muted">
              {initial.staffName
                ? `Ocenite uslugu kod: ${initial.staffName}`
                : "Ocenite uslugu"}
            </p>
            <RatingStars value={rating} size="lg" onChange={setRating} />
            <p className="h-5 text-sm font-medium" aria-live="polite">
              {RATING_WORD[rating]}
            </p>
          </div>

          <label className="grid gap-1.5 text-sm">
            <span className="text-muted">Komentar (nije obavezno)</span>
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              maxLength={MAX_REVIEW_COMMENT}
              rows={3}
              className="rounded-xl border border-accent-muted/30 bg-surface px-3 py-2.5 text-base outline-none transition focus:border-accent"
            />
          </label>

          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            disabled={!rating || saving}
            onClick={() => void submit()}
            className="rounded-full bg-accent px-6 py-3 font-display font-medium text-on-accent transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? (
              <span className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              "Pošalji ocenu"
            )}
          </button>
          <p className="text-center text-xs text-muted">
            Ocenu vidi samo salon.
          </p>
        </div>
      )}
    </main>
  );
}
