"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addFieldVisit,
  reverseFieldLocation,
  type FieldVisit,
} from "@/app/teren/actions/visits";
import { ButtonSpinner } from "@/components/BusyButton";
import { FieldMap } from "@/components/site/FieldMap";

const ratings = [1, 2, 3, 4, 5] as const;

export function FieldVisitForm({
  workerId,
  workerName,
  visits,
}: {
  workerId: string;
  workerName: string;
  visits: FieldVisit[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [salonName, setSalonName] = useState("");
  const [locationLabel, setLocationLabel] = useState("");
  const [pick, setPick] = useState<{ lat: number; lng: number } | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [purchased, setPurchased] = useState(false);
  const [plan, setPlan] = useState<"monthly" | "yearly" | null>(null);
  const [error, setError] = useState("");

  const showPurchase = rating === 5;

  const pins = useMemo(
    () => visits.filter((item) => item.lat != null && item.lng != null),
    [visits],
  );

  const onPick = (lat: number, lng: number) => {
    setPick({ lat, lng });
    void reverseFieldLocation(lat, lng).then((label) => {
      if (label) setLocationLabel(label);
    });
  };

  const submit = () => {
    if (busy) return;
    if (rating == null) {
      setError("Izaberite ocenu od 1 do 5.");
      return;
    }
    setBusy(true);
    setError("");
    void addFieldVisit({
      workerId,
      salonName,
      locationLabel,
      lat: pick?.lat ?? null,
      lng: pick?.lng ?? null,
      rating,
      purchased: showPurchase ? purchased : false,
      plan: showPurchase && purchased ? plan : null,
    })
      .then((result) => {
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setSalonName("");
        setLocationLabel("");
        setPick(null);
        setRating(null);
        setPurchased(false);
        setPlan(null);
        router.refresh();
      })
      .finally(() => setBusy(false));
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">{workerName}</h1>
        <Link href="/teren" className="text-sm text-muted hover:text-accent">
          Nazad
        </Link>
      </div>
      <p className="mt-2 text-sm text-muted">
        Klik na mapu beleži mesto. Pinovi su saloni koje ste već obišli.
      </p>
      <div className="mt-4">
        <FieldMap visits={pins} pick={pick} onPick={onPick} />
      </div>
      {visits.length > 0 ? (
        <ul className="mt-4 space-y-2 md:hidden">
          {visits.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-accent-muted/25 bg-surface px-3 py-2 text-sm text-background"
            >
              <p className="font-medium">{item.salonName}</p>
              <p className="text-background/70">{item.locationLabel}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-6 grid gap-3">
        <input
          value={salonName}
          onChange={(event) => setSalonName(event.target.value)}
          placeholder="Ime salona"
          aria-label="Ime salona"
          autoComplete="organization"
          className="rounded-xl border border-accent-muted/30 bg-background p-3"
        />
        <input
          value={locationLabel}
          onChange={(event) => setLocationLabel(event.target.value)}
          placeholder="Lokacija"
          aria-label="Lokacija"
          autoComplete="street-address"
          className="rounded-xl border border-accent-muted/30 bg-background p-3"
        />
        <div className="flex flex-wrap gap-2">
          {ratings.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setRating(value);
                if (value !== 5) {
                  setPurchased(false);
                  setPlan(null);
                }
              }}
              className={`h-11 w-11 rounded-full border text-sm font-medium transition ${
                rating === value
                  ? "border-accent bg-accent text-on-accent"
                  : "border-accent-muted/40 text-foreground hover:border-accent"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
        {showPurchase ? (
          <div className="space-y-3 rounded-2xl border border-accent-muted/25 p-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={purchased}
                onChange={(event) => {
                  setPurchased(event.target.checked);
                  if (!event.target.checked) setPlan(null);
                }}
              />
              Da li su kupili
            </label>
            {purchased ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPlan("monthly")}
                  className={`rounded-full px-4 py-2 text-sm ${
                    plan === "monthly"
                      ? "bg-accent text-on-accent"
                      : "border border-accent-muted/40"
                  }`}
                >
                  Mesečno
                </button>
                <button
                  type="button"
                  onClick={() => setPlan("yearly")}
                  className={`rounded-full px-4 py-2 text-sm ${
                    plan === "yearly"
                      ? "bg-accent text-on-accent"
                      : "border border-accent-muted/40"
                  }`}
                >
                  Godišnje
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
        {error ? <p className="text-sm text-accent">{error}</p> : null}
        <button
          type="button"
          onClick={submit}
          disabled={busy}
          className="h-12 w-12 rounded-full bg-accent text-2xl font-medium text-on-accent transition hover:bg-accent-hover disabled:opacity-60"
          aria-label="Dodaj posetu"
        >
          {busy ? <ButtonSpinner /> : "+"}
        </button>
      </div>
    </div>
  );
}
