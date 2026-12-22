"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import {
  clearEmployeeAboutPhoto,
  saveEmployeeAbout,
  uploadEmployeeAboutPhoto,
} from "@/app/admin/actions/about";
import {
  archiveEmployee,
  renameEmployee,
  restoreEmployee,
  type EmployeeProfileData,
} from "@/app/admin/actions/employees";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { BusyButton } from "@/components/BusyButton";
import { ConfirmCancelModal } from "@/components/ConfirmCancelModal";
import { EmployeeAccessCard } from "@/components/EmployeeAccessCard";
import { HoursSummaryList } from "@/components/HoursSummaryList";
import { PendingLink } from "@/components/PendingLink";
import { RatingStars } from "@/components/RatingStars";
import { SaveButton } from "@/components/SaveButton";
import { MAX_ABOUT_BIO } from "@/lib/about-page";
import { ownBreak } from "@/lib/booking";
import { termsLabel } from "@/lib/day-grid";
import { timeOffLabel } from "@/lib/time-off";
import { formatRating } from "@/lib/booking-rules";

const cardClass = "rounded-xl border border-accent-muted/25 bg-surface p-4";
const editLinkClass =
  "shrink-0 rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

function Card({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cardClass}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmployeeProfilePage({
  employeeId,
  initial = null,
  month = null,
  loadError = "",
}: {
  employeeId: string;
  initial?: EmployeeProfileData | null;
  month?: { reservations: number; earningsLabel: string; noShow: number } | null;
  loadError?: string;
}) {
  const router = useRouter();
  const photoInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initial?.name ?? "");
  const [bio, setBio] = useState(initial?.aboutBio ?? "");
  const [photoUrl, setPhotoUrl] = useState(initial?.photoUrl ?? null);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [draftBio, setDraftBio] = useState(bio);
  const [uploading, setUploading] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [message, setMessage] = useState("");

  const back = (
    <PendingLink
      href="/admin/zaposleni"
      className="mb-4 inline-block text-sm text-muted transition hover:text-accent-text"
    >
      ‹ Zaposleni
    </PendingLink>
  );

  if (!initial) {
    return (
      <AdminPageFrame title="Zaposleni">
        {back}
        <p className={loadError ? "text-sm text-danger" : "text-sm text-muted"}>
          {loadError || "Zaposleni nije pronađen."}
        </p>
      </AdminPageFrame>
    );
  }

  const save = async () => {
    if (draftName.trim() !== name) {
      const renamed = await renameEmployee(employeeId, draftName);
      if (!renamed.ok) {
        setMessage(renamed.error);
        return false;
      }
      setName(renamed.name);
    }
    if (draftBio.trim() !== bio) {
      const saved = await saveEmployeeAbout(employeeId, draftBio);
      if (!saved.ok) {
        setMessage(saved.error);
        return false;
      }
      setBio(draftBio.trim());
    }
    setMessage("");
    setEditing(false);
    // No refresh here: both actions expire the salon's cache tag, and Next
    // answers such an action with the page and its navigation rendered anew.
    return true;
  };

  const uploadPhoto = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setMessage("");
    try {
      const formData = new FormData();
      formData.set("file", file);
      const result = await uploadEmployeeAboutPhoto(employeeId, formData);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setPhotoUrl(
        result.data.employees.find((item) => item.id === initial.id)?.photoUrl ??
          null,
      );
    } finally {
      setUploading(false);
      if (photoInput.current) photoInput.current.value = "";
    }
  };

  const clearPhoto = async () => {
    const result = await clearEmployeeAboutPhoto(employeeId);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setPhotoUrl(null);
    setMessage("");
  };

  const archive = async () => {
    const result = await archiveEmployee(employeeId);
    setConfirmArchive(false);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    router.push("/admin/zaposleni");
    router.refresh();
  };

  const bringBack = async () => {
    const result = await restoreEmployee(employeeId);
    // The page comes back with the action, which expires the salon's cache.
    setMessage(result.ok ? "" : result.error);
  };

  const pause = initial.hours
    .map((item) => ownBreak(item))
    .find((item) => item !== null);
  const hoursHref = `/admin/zaposleni/${employeeId}/radno-vreme`;

  return (
    <AdminPageFrame>
      {back}
      <div className="grid max-w-2xl gap-4">
        <section className={cardClass}>
          <div className="flex items-start gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-accent-muted/30 bg-background text-lg font-semibold text-accent-text">
              {photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <span aria-hidden>{initials(name)}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-semibold break-words">{name}</h1>
              <p className="mt-1 text-sm whitespace-pre-line text-muted">
                {bio || "Bez opisa."}
              </p>
              {!editing && !initial.archived ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(name);
                    setDraftBio(bio);
                    setEditing(true);
                  }}
                  className="mt-2 text-sm text-accent-text underline-offset-4 hover:underline"
                >
                  Izmeni ime, opis i sliku
                </button>
              ) : null}
            </div>
          </div>

          {editing ? (
            <div className="mt-4 grid gap-3 border-t border-accent-muted/20 pt-4">
              <label className="grid gap-1 text-sm">
                <span className="text-muted">Ime</span>
                <input
                  type="text"
                  value={draftName}
                  maxLength={60}
                  onChange={(event) => setDraftName(event.target.value)}
                  className="rounded-xl border border-accent-muted/30 bg-background p-3"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted">
                  Opis (klijenti ga vide na stranici „O nama“)
                </span>
                <textarea
                  value={draftBio}
                  maxLength={MAX_ABOUT_BIO}
                  rows={3}
                  onChange={(event) => setDraftBio(event.target.value)}
                  className="rounded-xl border border-accent-muted/30 bg-background p-3"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => photoInput.current?.click()}
                  className={`${editLinkClass} disabled:opacity-50`}
                >
                  {uploading
                    ? "Šaljem sliku…"
                    : photoUrl
                      ? "Zameni sliku"
                      : "Dodaj sliku"}
                </button>
                {photoUrl ? (
                  <button
                    type="button"
                    onClick={() => void clearPhoto()}
                    className="rounded-lg border border-danger/40 px-3 py-1 text-sm hover:bg-danger/20"
                  >
                    Ukloni sliku
                  </button>
                ) : null}
                <input
                  ref={photoInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(event) =>
                    void uploadPhoto(event.target.files?.[0] ?? null)
                  }
                />
                <span className="text-xs text-muted">
                  Slika se čuva čim je izaberete.
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <SaveButton
                  onClick={() => save()}
                  className="rounded-full bg-accent px-6 py-2.5 font-medium text-on-accent transition hover:bg-accent-hover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setMessage("");
                  }}
                  className="rounded-full border border-accent-muted/40 px-6 py-2.5 text-sm transition hover:border-accent"
                >
                  Odustani
                </button>
              </div>
            </div>
          ) : null}
        </section>

        {message ? (
          <p role="alert" className="text-sm text-danger">
            {message}
          </p>
        ) : null}

        {initial.archived ? (
          <section className={cardClass}>
            <h2 className="font-semibold">U arhivi</h2>
            <p className="mt-1 text-sm text-muted">
              Klijenti ne mogu da zakažu kod ove osobe. Prošli termini i ocene
              su sačuvani. Ako je vratite, ima isto radno vreme i usluge kao
              pre, a link za ulaz pravite ponovo.
            </p>
            <BusyButton onClick={bringBack} className={`mt-3 ${editLinkClass}`}>
              Vrati
            </BusyButton>
          </section>
        ) : (
          <>
            <Card
              title="Radno vreme"
              action={
                <PendingLink href={hoursHref} className={editLinkClass}>
                  Izmeni
                </PendingLink>
              }
            >
              <HoursSummaryList
                hours={initial.hours}
                variant="compact"
                className="space-y-1"
              />
              {pause ? (
                <p className="mt-2 text-xs text-muted">
                  Pauza {pause.start}–{pause.end}
                </p>
              ) : null}
            </Card>

            <Card
              title="Odmor"
              action={
                <PendingLink href={`${hoursHref}#odmor`} className={editLinkClass}>
                  {initial.timeOff.length > 0 ? "Izmeni" : "Dodaj"}
                </PendingLink>
              }
            >
              {initial.timeOff.length === 0 ? (
                <p className="text-sm text-muted">Nema upisanog odmora.</p>
              ) : (
                <ul className="grid gap-1 text-sm">
                  {initial.timeOff.map((item) => (
                    <li key={item.id}>
                      {timeOffLabel(item, initial.today)}
                      {item.start <= initial.today ? (
                        <span className="text-xs text-accent-text">
                          {" "}
                          · sada na odmoru
                        </span>
                      ) : null}
                      {item.booked > 0 ? (
                        <span className="text-xs text-muted">
                          {" "}
                          · već upisano: {termsLabel(item.booked)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card
              title="Usluge koje radi"
              action={
                <PendingLink href={`${hoursHref}#usluge`} className={editLinkClass}>
                  Izmeni
                </PendingLink>
              }
            >
              {initial.serviceNames.length === 0 ? (
                <p className="text-sm text-muted">
                  {initial.serviceCount === 0
                    ? "Salon još nema usluga."
                    : "Ne radi nijednu uslugu, pa klijenti ne mogu da zakažu kod ove osobe."}
                </p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {initial.serviceNames.map((service) => (
                    <li
                      key={service}
                      className="rounded-full border border-accent-muted/30 px-2.5 py-1 text-xs"
                    >
                      {service}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <EmployeeAccessCard
              employeeId={employeeId}
              name={name}
              initial={initial.access}
            />
          </>
        )}

        {initial.reviews.enabled || initial.reviews.count > 0 ? (
          <Card
            title="Ocene klijenata"
            action={
              <PendingLink
                href="/admin/podesavanja/ocene"
                className={editLinkClass}
              >
                Podesi
              </PendingLink>
            }
          >
            {initial.reviews.average == null ? (
              <p className="text-sm text-muted">
                Još nema ocena. Klijent dobija mejl za ocenu posle termina kod
                ove osobe.
              </p>
            ) : (
              <>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="text-2xl font-semibold tabular-nums">
                    {formatRating(initial.reviews.average)}
                  </span>
                  <RatingStars value={initial.reviews.average} />
                  <span className="text-sm text-muted">
                    {initial.reviews.count}{" "}
                    {initial.reviews.count % 10 === 1 &&
                    initial.reviews.count % 100 !== 11
                      ? "ocena"
                      : initial.reviews.count % 10 >= 2 &&
                          initial.reviews.count % 10 <= 4 &&
                          (initial.reviews.count % 100 < 12 ||
                            initial.reviews.count % 100 > 14)
                        ? "ocene"
                        : "ocena"}
                  </span>
                </p>
                <ul className="mt-3 grid gap-2">
                  {initial.reviews.recent.map((review) => (
                    <li
                      key={review.id}
                      className="rounded-lg bg-background px-3 py-2 text-sm"
                    >
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <RatingStars value={review.rating} />
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                          {review.clientName}
                        </span>
                        <span className="text-xs text-muted">{review.day}</span>
                      </p>
                      {review.comment ? (
                        <p className="mt-1 text-muted [overflow-wrap:anywhere]">
                          {review.comment}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        ) : null}

        {month ? (
          <Card title="Ovaj mesec">
            <dl className="grid grid-cols-3 gap-2 text-center">
              {[
                { value: String(month.reservations), label: "termina" },
                { value: month.earningsLabel, label: "zarada" },
                { value: String(month.noShow), label: "nije došlo" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg bg-background px-2 py-3"
                >
                  <dd className="text-base font-semibold break-words">
                    {item.value}
                  </dd>
                  <dt className="mt-0.5 text-xs text-muted">{item.label}</dt>
                </div>
              ))}
            </dl>
          </Card>
        ) : null}

        <PendingLink
          href={`/admin/zaposleni/${employeeId}/termini`}
          className="block rounded-full bg-accent px-6 py-3 text-center font-medium text-on-accent transition hover:bg-accent-hover"
        >
          Termini: {name}
        </PendingLink>

        {initial.archived ? null : (
          <div>
            <button
              type="button"
              disabled={initial.onlyEmployee}
              onClick={() => setConfirmArchive(true)}
              className="w-full rounded-full border border-danger/40 px-6 py-3 text-sm text-danger transition hover:bg-danger/10 disabled:opacity-50"
            >
              Arhiviraj zaposlenog
            </button>
            {initial.onlyEmployee ? (
              <p className="mt-2 text-center text-xs text-muted">
                Mora ostati bar jedan zaposleni.
              </p>
            ) : null}
          </div>
        )}
      </div>

      {confirmArchive ? (
        <ConfirmCancelModal
          message={`Klijenti više neće moći da zakažu kod zaposlenog „${name}“, a link za ulaz prestaje da važi. Prošli termini i ocene ostaju.${
            initial.aheadCount > 0
              ? ` Budući termini (${initial.aheadCount}) ostaju bez zaposlenog, pa im izaberite drugog. Ako osobu vratite, ti termini joj se ne vraćaju sami.`
              : ""
          }`}
          confirmLabel="Arhiviraj"
          onConfirm={() => archive()}
          onClose={() => setConfirmArchive(false)}
        />
      ) : null}
    </AdminPageFrame>
  );
}
