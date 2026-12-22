"use client";

import { useRef, useState } from "react";
import { updateStaffPermissions } from "@/app/admin/actions/settings";
import { PendingLink } from "@/components/PendingLink";
import { RuleSwitchCard } from "@/components/RuleSwitchCard";
import { errorText, ShownError } from "@/lib/error-text";
import {
  type StaffPermissions,
  type TeamCalendar,
  STAFF_PRESET_OPTIONS,
  STAFF_PRESETS,
  presetOf,
} from "@/lib/staff-access";

const TEAM_CALENDAR_OPTIONS: Array<{ id: TeamCalendar; label: string }> = [
  { id: "none", label: "Ne vidi" },
  { id: "busy", label: "Samo „zauzeto“" },
  { id: "full", label: "Klijent i usluga" },
];

const pill = (active: boolean) =>
  `rounded-full border px-3.5 py-2 text-sm transition ${
    active
      ? "border-accent bg-accent text-on-accent"
      : "border-accent-muted/30 hover:border-accent"
  }`;

function GroupTitle({ children }: { children: string }) {
  return (
    <h2 className="mt-4 text-xs font-medium tracking-[0.2em] text-muted">
      {children}
    </h2>
  );
}

/**
 * What employees see and may do on /tim. Three ready-made choices on top,
 * every permission on its own below; a change shows at once and is saved
 * behind it, and goes back if saving fails.
 */
export function StaffAccessSection({ initial }: { initial: StaffPermissions }) {
  const [permissions, setPermissions] = useState(initial);
  const [message, setMessage] = useState("");
  // What the server last confirmed, to return to after a failed save.
  const saved = useRef(initial);
  // Only the answer to the newest change may touch the page.
  const latest = useRef(0);

  const save = (next: StaffPermissions) => {
    const request = ++latest.current;
    setPermissions(next);
    setMessage("");
    void updateStaffPermissions(next)
      .then((result) => {
        if (!result.ok) throw new ShownError(result.error);
        saved.current = result.permissions;
      })
      .catch((error: unknown) => {
        if (request !== latest.current) return;
        setPermissions(saved.current);
        setMessage(
          errorText(error, "Čuvanje nije uspelo."),
        );
      });
  };

  const change = (patch: Partial<StaffPermissions>) =>
    save({ ...permissions, ...patch });

  const preset = presetOf(permissions);
  const flag = (
    key: Exclude<keyof StaffPermissions, "teamCalendar">,
    title: string,
    description: string,
  ) => (
    <RuleSwitchCard
      title={title}
      description={description}
      checked={permissions[key]}
      onToggle={(checked) => change({ [key]: checked })}
    />
  );

  return (
    <div className="grid max-w-xl gap-4">
      <div
        role="radiogroup"
        aria-label="Gotov izbor dozvola"
        className="grid gap-2"
      >
        {STAFF_PRESET_OPTIONS.map((option) => {
          const active = preset === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => save(STAFF_PRESETS[option.id])}
              className={`rounded-xl border p-4 text-left transition ${
                active
                  ? "border-accent bg-accent-muted/15"
                  : "border-accent-muted/25 bg-surface hover:border-accent"
              }`}
            >
              <span className="block font-semibold">{option.label}</span>
              <span className="mt-1 block text-sm text-muted">
                {option.hint}
              </span>
            </button>
          );
        })}
        <p className="text-sm text-muted">
          {preset
            ? "Ispod možete da promenite svaku dozvolu posebno."
            : "Prilagođeno: dozvole ispod ne odgovaraju nijednom gotovom izboru."}
        </p>
      </div>

      {message ? (
        <p role="alert" className="text-sm text-danger">
          {message}
        </p>
      ) : null}

      <GroupTitle>KOLEGE</GroupTitle>
      <section className="rounded-xl border border-accent-muted/25 bg-surface p-4 sm:p-5">
        <h2 className="font-semibold">Termini kolega</h2>
        <p className="mt-1 text-sm text-muted">
          Koliko zaposleni vidi od tuđeg dana. Telefon tuđeg klijenta ne vidi
          nikad.
        </p>
        <div
          role="radiogroup"
          aria-label="Termini kolega"
          className="mt-3 flex flex-wrap gap-2"
        >
          {TEAM_CALENDAR_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={permissions.teamCalendar === option.id}
              onClick={() => change({ teamCalendar: option.id })}
              className={pill(permissions.teamCalendar === option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>
      {flag(
        "teamHours",
        "Radno vreme kolega",
        "Vidi ko radi kog dana i u koje vreme.",
      )}

      <GroupTitle>KLIJENTI</GroupTitle>
      {flag(
        "clientPhone",
        "Telefon klijenta",
        "Na svom terminu vidi broj i dugme „Pozovi“.",
      )}
      {flag(
        "clientNote",
        "Beleška o klijentu",
        "Vidi belešku koju salon vodi o klijentu i može da je menja.",
      )}
      {flag(
        "clientHistory",
        "Istorija klijenta",
        "Na svom terminu vidi kad je taj klijent ranije dolazio, na šta i kod koga.",
      )}

      <GroupTitle>TERMINI</GroupTitle>
      {flag(
        "markNoShow",
        "Označava nedolazak",
        "Dugme „Nije došao“ na svom terminu.",
      )}
      {flag(
        "book",
        "Upisuje nov termin",
        "Samo sebi, kad klijent pozove ili dođe bez zakazivanja.",
      )}
      {flag(
        "cancelMove",
        "Otkazuje i pomera",
        "Svoj termin, u svoje radno vreme i gde je slobodno. Pomera i zahtev upućen njemu, ako odgovara na zahteve.",
      )}

      <GroupTitle>ZAHTEVI KOJI ČEKAJU POTVRDU</GroupTitle>
      {flag(
        "confirmRequests",
        "Potvrđuje zahteve",
        "Zahteve upućene njemu, i one za „Prvi slobodni“ ako radi tu uslugu: uzima ih ko prvi potvrdi.",
      )}
      {flag(
        "rejectRequests",
        "Odbija zahteve",
        "Samo zahteve upućene njemu. Zahtev se otkazuje isto kao kad ga odbijete Vi.",
      )}

      <GroupTitle>O SEBI</GroupTitle>
      {flag(
        "editHours",
        "Menja svoje radno vreme",
        "Sam menja sate po danima. Isključeno: radno vreme menjate samo Vi.",
      )}
      {flag(
        "ownEarnings",
        "Vidi svoju zaradu",
        "Zbir cena svojih termina za tekući mesec.",
      )}
      {flag(
        "ownReviews",
        "Vidi svoje ocene",
        "Prosek i komentare klijenata, ako su ocene uključene.",
      )}

      <p className="text-sm text-muted">
        Link za ulazak pravite svakom posebno, na njegovom profilu u{" "}
        <PendingLink href="/admin/zaposleni" className="underline">
          Zaposleni
        </PendingLink>
        . Statistiku salona, podešavanja i spisak svih klijenata zaposleni ne
        vide ni sa jednim izborom.
      </p>
    </div>
  );
}
