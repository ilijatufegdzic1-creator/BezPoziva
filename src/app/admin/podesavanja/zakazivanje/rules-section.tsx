"use client";

import { useRef, useState } from "react";
import { updateBookingRules } from "@/app/admin/actions/settings";
import { RuleSwitchCard } from "@/components/RuleSwitchCard";
import { type BookingRules, BOOKING_RULE_LIMITS } from "@/lib/booking-rules";

/**
 * The salon's rules for cancelling and missed appointments. A change shows
 * at once and is saved behind it; if saving fails, the card goes back to
 * what the salon really has.
 */
export function RulesSection({ initial }: { initial: BookingRules }) {
  const [rules, setRules] = useState(initial);
  const [message, setMessage] = useState("");
  // What the server last confirmed, to return to after a failed save.
  const saved = useRef(initial);
  // Only the answer to the newest change may touch the cards.
  const latest = useRef(0);

  const change = (patch: Partial<BookingRules>) => {
    const request = ++latest.current;
    setRules((current) => ({ ...current, ...patch }));
    setMessage("");
    void updateBookingRules(patch)
      .then((result) => {
        if (!result.ok) throw new Error(result.error);
        saved.current = { ...saved.current, ...patch };
      })
      .catch((error: unknown) => {
        if (request !== latest.current) return;
        setRules(saved.current);
        setMessage(
          error instanceof Error ? error.message : "Čuvanje nije uspelo.",
        );
      });
  };

  const linkOff = !rules.clientManageEnabled;

  return (
    <div className="grid max-w-xl gap-4">
      <RuleSwitchCard
        title="Klijent menja termin sam"
        description="U mejlu sa potvrdom klijent dobija link preko kog otkazuje termin ili bira drugi. Isključeno: klijent mora da Vas pozove."
        checked={rules.clientManageEnabled}
        onToggle={(checked) => change({ clientManageEnabled: checked })}
      />

      <RuleSwitchCard
        title="Rok za otkazivanje"
        description="Posle roka klijent više ne može sam da otkaže ni da pomeri termin, pa Vam mesto ne ostane prazno u poslednji čas."
        checked={rules.cancelDeadlineEnabled}
        disabled={linkOff}
        onToggle={(checked) => change({ cancelDeadlineEnabled: checked })}
        stepper={{
          before: "Najkasnije",
          after: "h pre termina",
          value: rules.cancelDeadlineHours,
          ...BOOKING_RULE_LIMITS.cancelDeadlineHours,
          onChange: (value) => change({ cancelDeadlineHours: value }),
        }}
      />

      <RuleSwitchCard
        title="Limit otkazivanja"
        description="Koliko puta mesečno isti klijent može sam da otkaže. Posle toga mora da Vas pozove."
        checked={rules.cancelLimitEnabled}
        disabled={linkOff}
        onToggle={(checked) => change({ cancelLimitEnabled: checked })}
        stepper={{
          before: "Najviše",
          after: "otkazivanja mesečno",
          value: rules.cancelLimitPerMonth,
          ...BOOKING_RULE_LIMITS.cancelLimitPerMonth,
          onChange: (value) => change({ cancelLimitPerMonth: value }),
        }}
      />

      <RuleSwitchCard
        title="Pauza posle nedolazaka"
        description="Klijent koji se više puta nije pojavio ne može da zakaže preko sajta dok mu Vi to ponovo ne dozvolite na njegovoj kartici."
        checked={rules.noShowPauseEnabled}
        onToggle={(checked) => change({ noShowPauseEnabled: checked })}
        stepper={{
          before: "Posle",
          after: rules.noShowPauseAfter === 1 ? "nedolaska" : "nedolazaka",
          value: rules.noShowPauseAfter,
          ...BOOKING_RULE_LIMITS.noShowPauseAfter,
          onChange: (value) => change({ noShowPauseAfter: value }),
        }}
      />

      {linkOff ? (
        <p className="text-sm text-muted">
          Rok i limit važe za otkazivanje preko linka, pa su zaključani dok je
          link isključen.
        </p>
      ) : null}
      <p className="text-sm text-muted">
        Pravila važe samo za klijente. Vi iz admina uvek možete da otkažete,
        pomerite ili zakažete termin.
      </p>
      {message ? (
        <p role="alert" className="text-sm text-danger">
          {message}
        </p>
      ) : null}
    </div>
  );
}
