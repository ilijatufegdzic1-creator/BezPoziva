"use client";

import { useState } from "react";
import {
  createEmployee,
  deleteEmployee,
} from "@/app/admin/actions/employees";
import {
  addSalonClosedDay,
  deleteSalonClosedDay,
  type SettingsAdminData,
  updateSalonContact,
  updateSalonHours,
} from "@/app/admin/actions/settings";
import {
  type BusinessHours,
  CLOSED_DAY_PAST_MESSAGE,
  dateKeyFromDmy,
  formatClosedDateLabel,
  INITIAL_HOURS,
  todayInSalon,
} from "@/lib/booking";
import { AdminHoursEditor } from "@/components/AdminHoursEditor";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { ClientReminderCard } from "@/components/ClientReminderCard";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { HoursSummaryList } from "@/components/HoursSummaryList";
import { PendingLink } from "@/components/PendingLink";
import { SalonAccessSettings } from "@/components/SalonAccessSettings";
import { SaveButton } from "@/components/SaveButton";

type PendingDelete =
  | { kind: "closedDay"; id: string; label: string }
  | { kind: "employee"; id: string; label: string };

const DELETE_MESSAGES: Record<PendingDelete["kind"], string> = {
  closedDay: "Ovaj neradni dan će biti obrisan.",
  employee: "Ovaj zaposleni će biti obrisan.",
};

export function SettingsPage({
  initial = null,
  loadError = "",
}: {
  initial?: SettingsAdminData | null;
  loadError?: string;
}) {
  const [message, setMessage] = useState(loadError);
  const [employees, setEmployees] = useState(initial?.employees ?? []);
  const [newName, setNewName] = useState("");
  const [addingEmployee, setAddingEmployee] = useState(false);
  const [editingSalonHours, setEditingSalonHours] = useState(false);
  const [editingContact, setEditingContact] = useState(false);
  const [salonHours, setSalonHours] = useState<BusinessHours[]>(
    initial?.salonHours ?? INITIAL_HOURS,
  );
  const [closedDays, setClosedDays] = useState<string[]>(
    initial?.closedDays ?? [],
  );
  const [addingClosedDay, setAddingClosedDay] = useState(false);
  const [closedDayDay, setClosedDayDay] = useState("");
  const [closedDayMonth, setClosedDayMonth] = useState("");
  const [closedDayYear, setClosedDayYear] = useState("");
  const [closedDayError, setClosedDayError] = useState("");
  const [salonName, setSalonName] = useState(
    initial?.contact.salonName ?? "",
  );
  const [contactPhone, setContactPhone] = useState(
    initial?.contact.contactPhone ?? "",
  );
  const [contactEmail, setContactEmail] = useState(
    initial?.contact.contactEmail ?? "",
  );
  const [address, setAddress] = useState(initial?.contact.address ?? "");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null,
  );

  const handleSalonHourChange = async (
    day: number,
    key: "enabled" | "start" | "end",
    value: boolean | string,
  ) => {
    const previous = salonHours;
    const next = salonHours.map((item) =>
      item.day === day ? { ...item, [key]: value } : item,
    );
    setSalonHours(next);
    const result = await updateSalonHours(next);
    if (!result.ok) {
      setSalonHours(previous);
      setMessage(result.error);
      return;
    }
    setMessage("");
  };

  const updateClosedDayError = (day: string, month: string, year: string) => {
    if (!day || !month || !year) {
      setClosedDayError("");
      return;
    }
    const dateKey = dateKeyFromDmy(day, month, year);
    if (!dateKey) {
      setClosedDayError("");
      return;
    }
    setClosedDayError(dateKey < todayInSalon() ? CLOSED_DAY_PAST_MESSAGE : "");
  };

  const handleAddClosedDay = async () => {
    const dateKey = dateKeyFromDmy(closedDayDay, closedDayMonth, closedDayYear);
    if (!dateKey) {
      setClosedDayError("Izaberite dan, mesec i godinu.");
      return;
    }
    if (dateKey < todayInSalon()) {
      setClosedDayError(CLOSED_DAY_PAST_MESSAGE);
      return;
    }

    const result = await addSalonClosedDay(dateKey);
    if (!result.ok) {
      setClosedDayError(result.error);
      return;
    }
    setClosedDays(result.closedDays);
    setClosedDayDay("");
    setClosedDayMonth("");
    setClosedDayYear("");
    setClosedDayError("");
    setMessage("");
  };

  const handleDeleteClosedDay = async (dateKey: string) => {
    const result = await deleteSalonClosedDay(dateKey);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setClosedDays(result.closedDays);
    setPendingDelete(null);
    setMessage("");
  };

  const handleAddEmployee = async () => {
    const name = newName.trim();
    const result = await createEmployee(name);
    if (!result.ok) {
      setMessage(result.error);
      return false;
    }
    setEmployees((current) => [
      ...current,
      { id: result.id, name, description: "" },
    ]);
    setNewName("");
    setAddingEmployee(false);
    setMessage("");
    return true;
  };

  const handleDeleteEmployee = async (id: string) => {
    const result = await deleteEmployee(id);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setEmployees((current) => current.filter((item) => item.id !== id));
    setMessage("");
    setPendingDelete(null);
  };

  const handleSaveSalonContact = async () => {
    const result = await updateSalonContact(
      salonName,
      contactPhone,
      address,
      contactEmail,
    );
    if (!result.ok) {
      setMessage(result.error);
      return false;
    }
    setSalonName(result.appearance.salonName);
    setContactPhone(result.appearance.contactPhone);
    setAddress(result.appearance.address);
    setContactEmail(result.appearance.contactEmail);
    setEditingContact(false);
    setMessage("");
    return true;
  };

  return (
    <AdminPageFrame
      title="Podešavanja"
      subtitle="Radno vreme, zaposleni, opšte informacije i usluge."
    >
      <div className="grid gap-8 lg:gap-10">
        <div className="rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-xl font-semibold">Katalog</h2>
            <PendingLink
              href="/admin/usluge"
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
            >
              Izmeni
            </PendingLink>
          </div>
          <p className="mt-1 text-sm text-muted">Usluge</p>
        </div>

        <div className="rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-xl font-semibold">Neradni dani</h2>
            <button
              type="button"
              onClick={() => {
                setAddingClosedDay((open) => {
                  if (open) {
                    setClosedDayDay("");
                    setClosedDayMonth("");
                    setClosedDayYear("");
                    setClosedDayError("");
                  }
                  return !open;
                });
              }}
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
            >
              {addingClosedDay ? "Zatvori" : "Dodaj"}
            </button>
          </div>
          {closedDays.filter((dateKey) => dateKey >= todayInSalon()).length ===
          0 ? (
            <p className="text-sm text-muted">Nema dodatnih neradnih dana.</p>
          ) : (
            <ul className="grid gap-2">
              {closedDays
                .filter((dateKey) => dateKey >= todayInSalon())
                .map((dateKey) => (
                  <li
                    key={dateKey}
                    className="flex items-center justify-between gap-3 rounded-xl border bg-surface border-accent-muted/20 px-3 py-2 text-sm"
                  >
                    <span>{formatClosedDateLabel(dateKey)}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          kind: "closedDay",
                          id: dateKey,
                          label: formatClosedDateLabel(dateKey),
                        })
                      }
                      className="rounded-lg border border-danger/40 px-3 py-1 text-sm hover:bg-danger/20"
                    >
                      Obriši
                    </button>
                  </li>
                ))}
            </ul>
          )}
          {addingClosedDay ? (
            <div className="mt-4 border-t border-accent-muted/20 pt-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="grid min-w-0 flex-1 grid-cols-3 items-end gap-2">
                  <label className="grid min-w-0 gap-1 text-xs text-muted">
                    Dan
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      placeholder="dd"
                      value={closedDayDay}
                      onChange={(event) => {
                        const next = event.target.value.replace(/\D/g, "");
                        setClosedDayDay(next);
                        updateClosedDayError(
                          next,
                          closedDayMonth,
                          closedDayYear,
                        );
                      }}
                      className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground"
                    />
                  </label>
                  <label className="grid min-w-0 gap-1 text-xs text-muted">
                    Mesec
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      placeholder="mm"
                      value={closedDayMonth}
                      onChange={(event) => {
                        const next = event.target.value.replace(/\D/g, "");
                        setClosedDayMonth(next);
                        updateClosedDayError(closedDayDay, next, closedDayYear);
                      }}
                      className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground"
                    />
                  </label>
                  <label className="grid min-w-0 gap-1 text-xs text-muted">
                    Godina
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="gggg"
                      value={closedDayYear}
                      onChange={(event) => {
                        const next = event.target.value.replace(/\D/g, "");
                        setClosedDayYear(next);
                        updateClosedDayError(
                          closedDayDay,
                          closedDayMonth,
                          next,
                        );
                      }}
                      className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 text-sm text-foreground"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => void handleAddClosedDay()}
                  className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
                >
                  Potvrdi
                </button>
              </div>
              {closedDayError ? (
                <p className="mt-2 text-sm text-danger">{closedDayError}</p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-xl font-semibold">Radno vreme</h2>
            <button
              type="button"
              onClick={() => setEditingSalonHours((open) => !open)}
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
            >
              {editingSalonHours ? "Zatvori" : "Izmeni"}
            </button>
          </div>
          <HoursSummaryList hours={salonHours} className="space-y-2" />
          {editingSalonHours ? (
            <div className="mt-4">
              <AdminHoursEditor
                hours={salonHours}
                onChange={(day, key, value) =>
                  void handleSalonHourChange(day, key, value)
                }
              />
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
          <h2 className="mb-3 text-lg font-semibold">Zaposleni</h2>
          <p className="mb-3 text-sm text-muted">
            Ako radite sami, unesite sebe kao zaposlenog.
          </p>
          <div className="grid gap-3">
            {employees.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border bg-surface border-accent-muted/20 p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-medium">{item.name}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
                    <PendingLink
                      href={`/admin/zaposleni/${item.id}/radno-vreme`}
                      className="rounded-lg border border-accent-muted/40 px-3 py-1.5 text-center text-sm transition hover:bg-accent-muted/20"
                    >
                      Radno vreme
                    </PendingLink>
                    <PendingLink
                      href={`/admin/zaposleni/${item.id}/termini`}
                      className="rounded-lg border border-accent-muted/40 px-3 py-1.5 text-center text-sm transition hover:bg-accent-muted/20"
                    >
                      Termini
                    </PendingLink>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          kind: "employee",
                          id: item.id,
                          label: item.name,
                        })
                      }
                      className="rounded-lg border border-danger/40 px-3 py-1.5 text-sm hover:bg-danger/20"
                    >
                      Obriši
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-4">
            {addingEmployee ? (
              <div className="flex flex-col gap-3 md:flex-row">
                <input
                  type="text"
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void handleAddEmployee();
                  }}
                  placeholder="Ime zaposlenog"
                  className="flex-1 rounded-xl border border-accent-muted/30 bg-background p-3"
                />
                <SaveButton
                  onClick={() => handleAddEmployee()}
                  className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setAddingEmployee(false);
                    setNewName("");
                  }}
                  className="rounded-full border border-accent-muted/40 px-6 py-3 text-sm transition hover:border-accent"
                >
                  Odustani
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingEmployee(true)}
                className="rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
              >
                Dodaj
              </button>
            )}
          </div>
        </div>

        <div className="rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Opšte informacije</h2>
            <button
              type="button"
              onClick={() => setEditingContact((open) => !open)}
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
            >
              {editingContact ? "Zatvori" : "Izmeni"}
            </button>
          </div>

          {!editingContact &&
          (salonName || contactPhone || contactEmail || address) ? (
            <div className="mb-3 space-y-1 text-sm text-muted">
              {salonName ? <p>Naziv lokala: {salonName}</p> : null}
              {contactPhone ? <p>Kontakt: {contactPhone}</p> : null}
              {contactEmail ? <p>Email: {contactEmail}</p> : null}
              {address ? <p>Adresa: {address}</p> : null}
            </div>
          ) : null}

          {editingContact ? (
            <div className="grid gap-3 rounded-xl border border-accent-muted/20 bg-background p-4">
              <label className="grid gap-1 text-sm">
                <span className="text-muted">Naziv lokala</span>
                <input
                  type="text"
                  value={salonName}
                  onChange={(event) => setSalonName(event.target.value)}
                  placeholder="Naziv lokala"
                  className="rounded-xl border border-accent-muted/30 bg-background p-3"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted">Kontakt</span>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(event) => setContactPhone(event.target.value)}
                  placeholder="Broj telefona"
                  className="rounded-xl border border-accent-muted/30 bg-background p-3"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted">Email</span>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(event) => setContactEmail(event.target.value)}
                  placeholder="Email"
                  className="rounded-xl border border-accent-muted/30 bg-background p-3"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted">Adresa</span>
                <input
                  type="text"
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder="Adresa"
                  className="rounded-xl border border-accent-muted/30 bg-background p-3"
                />
              </label>
              <SaveButton
                onClick={() => handleSaveSalonContact()}
                className="w-fit rounded-full bg-accent px-5 py-2 text-sm font-medium text-on-accent transition hover:bg-accent-hover"
              />
            </div>
          ) : null}
        </div>

        {initial ? (
          <ClientReminderCard
            initial={initial.clientReminder}
            onMessage={setMessage}
          />
        ) : null}

        {initial?.access ? <SalonAccessSettings access={initial.access} /> : null}
      </div>

      {message ? (
        <p className="mt-4 rounded-xl border bg-surface border-accent-muted/20 p-4 text-sm text-foreground">
          {message}
        </p>
      ) : null}

      {pendingDelete ? (
        <ConfirmCancelModal
          message={DELETE_MESSAGES[pendingDelete.kind]}
          confirmLabel="Obriši"
          onConfirm={() => {
            if (pendingDelete.kind === "closedDay") {
              return handleDeleteClosedDay(pendingDelete.id);
            }
            return handleDeleteEmployee(pendingDelete.id);
          }}
          onClose={() => setPendingDelete(null)}
        />
      ) : null}
    </AdminPageFrame>
  );
}
