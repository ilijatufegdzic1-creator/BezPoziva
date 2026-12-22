"use client";

import { useRef, useState } from "react";
import { updateReviewSettings } from "@/app/admin/actions/settings";
import { RuleSwitchCard } from "@/components/RuleSwitchCard";
import {
  REVIEW_DELAY_OPTIONS,
  type ReviewDelayHours,
  type ReviewSettings,
} from "@/lib/booking-rules";
import { errorText, ShownError } from "@/lib/error-text";

/** Whether clients are asked to rate their visit, and how long after it. */
export function ReviewsSection({
  initial,
  sendsEmail,
}: {
  initial: ReviewSettings;
  /** Only a client's salon emails; our demos never do. */
  sendsEmail: boolean;
}) {
  const [settings, setSettings] = useState(initial);
  const [message, setMessage] = useState("");
  const saved = useRef(initial);
  const latest = useRef(0);

  const change = (patch: Partial<ReviewSettings>) => {
    const request = ++latest.current;
    setSettings((current) => ({ ...current, ...patch }));
    setMessage("");
    void updateReviewSettings(patch)
      .then((result) => {
        if (!result.ok) throw new ShownError(result.error);
        saved.current = { ...saved.current, ...patch };
      })
      .catch((error: unknown) => {
        if (request !== latest.current) return;
        setSettings(saved.current);
        setMessage(
          errorText(error, "Čuvanje nije uspelo."),
        );
      });
  };

  return (
    <div className="grid max-w-xl gap-4">
      <RuleSwitchCard
        title="Ocene posle termina"
        description="Klijent posle termina dobija mejl „Ocenite uslugu“ i jednim dodirom daje ocenu od 1 do 5 zaposlenom kod kog je bio."
        checked={settings.enabled}
        onToggle={(checked) => change({ enabled: checked })}
      >
        <p className="text-sm text-muted">Mejl šaljemo</p>
        <div
          className="mt-2 flex flex-wrap gap-2"
          role="radiogroup"
          aria-label="Kada šaljemo mejl za ocenu"
        >
          {REVIEW_DELAY_OPTIONS.map((option) => {
            const selected = settings.delayHours === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() =>
                  change({ delayHours: option.value as ReviewDelayHours })
                }
                className={`rounded-full border px-4 py-2 text-sm transition ${
                  selected
                    ? "border-accent bg-accent text-on-accent"
                    : "border-accent-muted/30 bg-surface text-muted hover:border-accent hover:text-accent-text"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </RuleSwitchCard>

      <p className="text-sm text-muted">
        Ocene vidite samo Vi, na profilu svakog zaposlenog. Klijenti ih na
        sajtu ne vide. Mejl ne ide za termin na koji klijent nije došao ni za
        termin bez izabranog zaposlenog.
      </p>
      {!sendsEmail ? (
        <p className="text-sm text-muted">
          Na demo sajtu se mejlovi ne šalju, pa ovde ocene neće stizati.
        </p>
      ) : null}
      {message ? (
        <p role="alert" className="text-sm text-danger">
          {message}
        </p>
      ) : null}
    </div>
  );
}
