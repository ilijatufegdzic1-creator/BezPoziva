"use client";

import { useState } from "react";
import {
  type SettingsAdminData,
  updateSalonContact,
} from "@/app/admin/actions/settings";
import { SaveButton } from "@/components/SaveButton";

const inputClass = "rounded-xl border border-accent-muted/30 bg-background p-3";

export function ContactForm({
  initial,
}: {
  initial: SettingsAdminData["contact"];
}) {
  const [salonName, setSalonName] = useState(initial.salonName);
  const [contactPhone, setContactPhone] = useState(initial.contactPhone);
  const [contactEmail, setContactEmail] = useState(initial.contactEmail);
  const [address, setAddress] = useState(initial.address);
  const [error, setError] = useState("");

  const save = async () => {
    const result = await updateSalonContact(
      salonName,
      contactPhone,
      address,
      contactEmail,
    );
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setSalonName(result.appearance.salonName);
    setContactPhone(result.appearance.contactPhone);
    setAddress(result.appearance.address);
    setContactEmail(result.appearance.contactEmail);
    setError("");
    return true;
  };

  return (
    <div className="grid max-w-xl gap-3 rounded-xl border border-accent-muted/25 bg-surface p-4 sm:p-5">
      <label className="grid gap-1 text-sm">
        <span className="text-muted">Naziv lokala</span>
        <input
          type="text"
          value={salonName}
          onChange={(event) => setSalonName(event.target.value)}
          className={inputClass}
        />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="text-muted">Kontakt telefon</span>
        <input
          type="tel"
          value={contactPhone}
          onChange={(event) => setContactPhone(event.target.value)}
          className={inputClass}
        />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="text-muted">Email</span>
        <input
          type="email"
          value={contactEmail}
          onChange={(event) => setContactEmail(event.target.value)}
          className={inputClass}
        />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="text-muted">Adresa</span>
        <input
          type="text"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          className={inputClass}
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <SaveButton
        onClick={() => save()}
        className="w-fit rounded-full bg-accent px-6 py-2.5 font-medium text-on-accent transition hover:bg-accent-hover"
      />
    </div>
  );
}
