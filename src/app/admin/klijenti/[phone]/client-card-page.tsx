"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  allowClientBooking,
  eraseClient,
  getClientHistory,
  redeemLoyaltyReward,
  saveClientNote,
  type ClientCard,
  type ClientHistoryItem,
  type ClientHistoryState,
} from "@/app/admin/actions/clients";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { BusyButton } from "@/components/BusyButton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PendingLink } from "@/components/PendingLink";
import { displayPrice } from "@/lib/booking";
import { contactLinks } from "@/lib/contact-links";
import { noShowsLabel } from "@/lib/booking-rules";
import { errorText } from "@/lib/error-text";
import { type ClientLoyalty, stampsWord } from "@/lib/loyalty";
import { CLIENTS_PATH } from "../client-path";
import { SaveButton } from "@/components/SaveButton";
import { MAX_CLIENT_NOTE, agoLabel, daysWord, plural } from "../client-text";
import { dropSavedClient, updateSavedClientLoyalty } from "../list-snapshot";

const cardClass = "rounded-xl border border-accent-muted/25 bg-surface p-3.5";

const contactButtonClass =
  "flex-1 rounded-[10px] border border-accent-muted/40 py-3 text-center text-[13px] transition hover:border-accent hover:bg-accent-muted/10";

/** What happened with an appointment, when it is not simply "came and paid". */
const STATE_LABEL: Record<ClientHistoryState, string> = {
  done: "",
  upcoming: "zakazan",
  pending: "čeka potvrdu",
  unconfirmed: "nepotvrđen termin",
  no_show: "propušten termin",
  cancelled: "otkazan termin",
};

const isMissed = (state: ClientHistoryState) =>
  state === "no_show" || state === "cancelled" || state === "unconfirmed";

const capitalized = (text: string) =>
  text ? text[0].toUpperCase() + text.slice(1) : text;

/** "Dolazi svakih 24 dana · poslednji put pre 5 dana", or what is known of it. */
const rhythmLine = (avgDays: number | null, daysSinceVisit: number | null) => {
  const parts: string[] = [];
  if (avgDays != null && avgDays >= 1) {
    parts.push(
      avgDays === 1
        ? "dolazi svaki dan"
        : `dolazi svakih ${avgDays} ${daysWord(avgDays)}`,
    );
  }
  if (daysSinceVisit != null) {
    parts.push(`poslednji put ${agoLabel(daysSinceVisit)}`);
  }
  return capitalized(parts.join(" · "));
};

function BackLink() {
  return (
    <PendingLink
      href={CLIENTS_PATH}
      className="inline-block text-[13px] text-accent-text hover:underline"
    >
      ‹ Klijenti
    </PendingLink>
  );
}

export function ClientCardPage({
  card,
  loadError = "",
}: {
  card: ClientCard | null;
  loadError?: string;
}) {
  if (!card) {
    return (
      <AdminPageFrame>
        <BackLink />
        <p
          className={`mt-3 ${cardClass} text-sm ${
            loadError ? "text-danger" : "text-muted"
          }`}
        >
          {loadError || "Klijent nije pronađen."}
        </p>
      </AdminPageFrame>
    );
  }
  return <ClientCardView card={card} />;
}

/**
 * Shown while missed appointments keep the client from booking online, with
 * the one button that lets them book again.
 */
function BookingPauseCard({
  phone,
  pause,
}: {
  phone: string;
  pause: NonNullable<ClientCard["bookingPause"]>;
}) {
  const [allowed, setAllowed] = useState(false);
  const [error, setError] = useState("");

  const allow = async () => {
    const result = await allowClientBooking(phone);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    setAllowed(true);
  };

  if (allowed) {
    return (
      <p className={`${cardClass} text-[13px] text-muted`}>
        Klijent ponovo može da zakazuje preko sajta.
      </p>
    );
  }
  return (
    <section
      aria-label="Online zakazivanje pauzirano"
      className="grid gap-2.5 rounded-xl border border-danger/30 bg-danger-tint p-3.5"
    >
      <div>
        <h2 className="text-sm font-semibold">Online zakazivanje je pauzirano</h2>
        <p className="mt-1 text-[13px] text-muted">
          Klijent ima {noShowsLabel(pause.noShows)}, a pauza se uključuje posle{" "}
          {noShowsLabel(pause.after)}. Preko sajta ne može da zakaže dok mu to
          ne dozvolite; Vi ga i dalje možete upisati iz admina.
        </p>
      </div>
      <BusyButton
        onClick={allow}
        className="w-fit rounded-full border border-accent-muted/40 bg-surface px-4 py-2 text-[13px] transition hover:border-accent"
      >
        Dozvoli ponovo
      </BusyButton>
      {error ? (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function ClientCardView({ card }: { card: ClientCard }) {
  const [loyalty, setLoyalty] = useState(card.loyalty);
  const links = contactLinks(card.phone);
  const rhythm = rhythmLine(card.avgDays, card.daysSinceVisit);

  const handleLoyaltyChange = (next: ClientLoyalty | null) => {
    setLoyalty(next);
    updateSavedClientLoyalty(card.phone, next);
  };

  return (
    <AdminPageFrame>
      <div className="mb-4">
        <BackLink />
        <h1 className="mt-1.5 text-2xl font-semibold [overflow-wrap:anywhere] md:text-3xl">
          {card.names.join(", ")}
        </h1>
        <p className="mt-1 text-sm text-muted">{card.phone}</p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2 lg:items-start lg:gap-4">
        <div className="grid min-w-0 gap-3">
          {links ? (
            <div className="flex gap-2">
              <a href={links.tel} className={contactButtonClass}>
                Pozovi
              </a>
              <a
                href={`sms:${links.tel.slice("tel:".length)}`}
                className={contactButtonClass}
              >
                Pošalji poruku
              </a>
            </div>
          ) : null}

          <section aria-label="Pregled" className={`${cardClass} grid gap-2.5`}>
            <dl className="grid grid-cols-3 gap-2">
              <ClientStat
                value={card.reserved}
                label={plural(
                  card.reserved,
                  "rezervacija",
                  "rezervacije",
                  "rezervacija",
                )}
              />
              <ClientStat
                value={card.showedUp}
                label={plural(card.showedUp, "dolazak", "dolaska", "dolazaka")}
              />
              <ClientStat
                value={card.noShow}
                label={plural(
                  card.noShow,
                  "nedolazak",
                  "nedolaska",
                  "nedolazaka",
                )}
              />
            </dl>
            {rhythm || card.emails.length > 0 ? (
              <div className="grid gap-1 border-t border-accent-muted/20 pt-2.5 text-[13px] text-muted">
                {rhythm ? <p>{rhythm}</p> : null}
                {card.emails.length > 0 ? (
                  <p className="[overflow-wrap:anywhere]">
                    {card.emails.map((email, index) => (
                      <span key={email}>
                        {index > 0 ? ", " : null}
                        <a
                          href={`mailto:${email}`}
                          className="underline decoration-accent-muted/60 underline-offset-2 hover:text-foreground"
                        >
                          {email}
                        </a>
                      </span>
                    ))}
                  </p>
                ) : null}
              </div>
            ) : null}
          </section>

          {card.bookingPause ? (
            <BookingPauseCard phone={card.phone} pause={card.bookingPause} />
          ) : null}

          <ClientNoteCard phone={card.phone} initial={card.note} />

          {loyalty ? (
            <ClientLoyaltyCard
              phone={card.phone}
              names={card.names}
              reward={card.loyaltyReward}
              loyalty={loyalty}
              onChange={handleLoyaltyChange}
            />
          ) : null}
        </div>

        <ClientHistoryCard
          phone={card.phone}
          initial={card.history}
          initialHasMore={card.historyHasMore}
        />
      </div>

      <EraseClient phone={card.phone} names={card.names} />
    </AdminPageFrame>
  );
}

/** At the very end of the card: rarely needed, and it cannot be undone. */
function EraseClient({ phone, names }: { phone: string; names: string[] }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  const erase = async () => {
    const result = await eraseClient(phone);
    if (!result.ok) {
      setConfirming(false);
      setError(result.error);
      return;
    }
    dropSavedClient(phone);
    router.replace(CLIENTS_PATH);
  };

  return (
    <div className="mt-8">
      <button
        type="button"
        onClick={() => {
          setError("");
          setConfirming(true);
        }}
        className="text-[13px] text-muted underline underline-offset-2 transition hover:text-danger"
      >
        Obriši podatke klijenta
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-[13px] text-danger">
          {error}
        </p>
      ) : null}
      {confirming ? (
        <ConfirmDialog
          title="Obrisati podatke klijenta?"
          description={`${names.join(", ")}: brišu se ime, telefon, email, beleška, pečati i ocene. Termini ostaju u statistici bez imena. Ovo ne može da se vrati.`}
          confirmLabel="Obriši"
          onConfirm={erase}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </div>
  );
}

/** What the salon wants to remember about this client; clients never see it. */
function ClientNoteCard({ phone, initial }: { phone: string; initial: string }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    const result = await saveClientNote(phone, draft);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setSaved(result.note);
    setDraft(result.note);
    setError("");
    setEditing(false);
    return true;
  };

  return (
    <section aria-labelledby="client-note-title" className={cardClass}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="client-note-title" className="text-sm font-semibold">
          Beleška
        </h2>
        {!editing ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
          >
            {saved ? "Izmeni" : "Dodaj"}
          </button>
        ) : null}
      </div>
      {editing ? (
        <div className="mt-2 grid gap-2">
          <textarea
            aria-labelledby="client-note-title"
            autoFocus
            rows={3}
            maxLength={MAX_CLIENT_NOTE}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Npr. voli kraće sa strane. Bez podataka o zdravlju."
            className="rounded-xl border border-accent-muted/30 bg-background p-3 text-sm"
          />
          {error ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <SaveButton
              onClick={() => save()}
              className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
            />
            <button
              type="button"
              onClick={() => {
                setDraft(saved);
                setError("");
                setEditing(false);
              }}
              className="rounded-full border border-accent-muted/40 px-5 py-2 text-sm transition hover:border-accent"
            >
              Odustani
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-1.5 text-[13px] whitespace-pre-line text-muted">
          {saved || "Vidi je samo salon. Ovde ide sve što vredi zapamtiti o klijentu."}
        </p>
      )}
    </section>
  );
}

function ClientStat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function ClientLoyaltyCard({
  phone,
  names,
  reward,
  loyalty,
  onChange,
}: {
  phone: string;
  names: string[];
  reward: string;
  loyalty: ClientLoyalty;
  onChange: (loyalty: ClientLoyalty | null) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const filled = Math.min(loyalty.points, loyalty.goal);
  const missing = Math.max(0, loyalty.goal - loyalty.points);
  const rewardText = reward.trim().replace(/[.!\s]+$/, "");
  const progress = loyalty.ready
    ? `Nagrada spremna${rewardText ? `: ${rewardText}` : ""}`
    : `Još ${missing} ${stampsWord(missing)} do nagrade${
        rewardText ? `: ${rewardText}` : ""
      }`;

  const redeem = async () => {
    const result = await redeemLoyaltyReward(phone);
    setConfirming(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    onChange(result.loyalty);
  };

  return (
    <section
      aria-labelledby="client-loyalty-title"
      className="grid gap-2.5 rounded-xl border border-accent-muted/60 bg-surface p-3.5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="client-loyalty-title" className="text-lg font-semibold">
          Program lojalnosti
        </h2>
        <span className="font-semibold tabular-nums text-accent-text">
          {loyalty.points}/{loyalty.goal}
        </span>
      </div>
      <div
        role="img"
        aria-label={`Pečati: ${loyalty.points} od ${loyalty.goal}`}
        className="grid gap-1.5"
        // A dot is at most 2rem wide; with many points they share the row.
        style={{
          gridTemplateColumns: `repeat(${loyalty.goal}, minmax(0, 2rem))`,
        }}
      >
        {Array.from({ length: loyalty.goal }, (_, index) => (
          <span
            key={index}
            // After a reward is used the dots empty one after another.
            className={`aspect-square rounded-full border transition-colors duration-300 motion-reduce:transition-none ${
              index < filled
                ? "border-accent bg-accent"
                : "border-accent-muted/60 bg-transparent"
            }`}
            style={{ transitionDelay: `${index * 40}ms` }}
          />
        ))}
      </div>
      <p className="text-[13px] text-muted">
        {progress} · iskorišćene nagrade: {loyalty.redeemedCount}
      </p>
      {loyalty.lastReward ? (
        <p className="text-[13px] text-muted">
          Poslednja nagrada: {loyalty.lastReward.when} ·{" "}
          {loyalty.lastReward.text}
        </p>
      ) : null}
      {loyalty.ready ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="w-full rounded-full bg-accent px-4 py-2.5 text-sm font-medium text-on-accent transition hover:bg-accent-hover sm:w-fit"
        >
          Iskoristi nagradu
        </button>
      ) : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}

      {confirming ? (
        <ConfirmDialog
          title="Iskoristiti nagradu?"
          description={`${names.join(", ")}${
            rewardText ? ` · ${rewardText}` : ""
          }. Sa kartice se skida ${loyalty.goal} ${stampsWord(loyalty.goal)}.`}
          confirmLabel="Iskoristi nagradu"
          onConfirm={redeem}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </section>
  );
}

function ClientHistoryCard({
  phone,
  initial,
  initialHasMore,
}: {
  phone: string;
  initial: ClientHistoryItem[];
  initialHasMore: boolean;
}) {
  const [items, setItems] = useState(initial);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [error, setError] = useState("");

  const loadMore = async () => {
    try {
      const page = await getClientHistory(phone, items.length);
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...page.items.filter((item) => !seen.has(item.id))];
      });
      setHasMore(page.hasMore);
      setError("");
    } catch (error) {
      setError(
        errorText(error, "Greška pri učitavanju."),
      );
    }
  };

  return (
    <section
      aria-labelledby="client-history-title"
      className={`${cardClass} min-w-0 pb-1`}
    >
      <h2 id="client-history-title" className="mb-2 text-lg font-semibold">
        Istorija termina
      </h2>
      <ul>
        {items.map((item) => (
          <ClientHistoryRow key={item.id} item={item} />
        ))}
      </ul>
      {error ? <p className="pb-2 text-sm text-danger">{error}</p> : null}
      {hasMore ? (
        <div className="border-t border-accent-muted/20 py-2.5">
          <BusyButton
            onClick={loadMore}
            className="w-full rounded-full border border-accent-muted/40 px-4 py-2 text-[13px] transition hover:border-accent hover:bg-accent-muted/10"
          >
            Prikaži još
          </BusyButton>
        </div>
      ) : null}
    </section>
  );
}

function ClientHistoryRow({ item }: { item: ClientHistoryItem }) {
  const missed = isMissed(item.state);
  const what = [
    item.day,
    item.service,
    // A missed appointment says what went wrong where the employee would be.
    missed ? "" : item.employee,
    STATE_LABEL[item.state],
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li
      className={`flex justify-between gap-3 border-t border-accent-muted/20 py-2.5 text-[13px] ${
        missed ? "text-muted" : ""
      }`}
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{what}</span>
      {item.price ? (
        <span className="shrink-0 tabular-nums whitespace-nowrap">
          {displayPrice(item.price)}
        </span>
      ) : (
        <span aria-hidden className="shrink-0">
          —
        </span>
      )}
    </li>
  );
}
