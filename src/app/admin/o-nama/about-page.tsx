"use client";

import { useRef, useState } from "react";
import {
  clearEmployeeAboutPhoto,
  deleteAboutImage,
  saveAboutText,
  saveEmployeeAbout,
  setAboutPageVisible,
  setAboutTeamVisible,
  uploadAboutImage,
  uploadEmployeeAboutPhoto,
} from "@/app/admin/actions/about";
import { AccentSwitch } from "@/components/AccentSwitch";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { PendingLink } from "@/components/PendingLink";
import { SaveButton } from "@/components/SaveButton";
import {
  MAX_ABOUT_BIO,
  MAX_ABOUT_IMAGES,
  MAX_ABOUT_TEXT,
  type AboutPageData,
} from "@/lib/about-page";

export function AboutAdminPage({
  initial = null,
  loadError = "",
}: {
  initial?: AboutPageData | null;
  loadError?: string;
}) {
  const [data, setData] = useState<AboutPageData | null>(initial);
  const [aboutText, setAboutText] = useState(initial?.aboutText ?? "");
  const [editingText, setEditingText] = useState(false);
  const [editingEmployees, setEditingEmployees] = useState(false);
  const [bios, setBios] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (initial?.employees ?? []).map((item) => [item.id, item.aboutBio]),
    ),
  );
  const [message, setMessage] = useState(loadError);
  const [uploading, setUploading] = useState(false);
  const galleryInput = useRef<HTMLInputElement>(null);
  const photoInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const applyData = (next: AboutPageData) => {
    setData(next);
    setAboutText(next.aboutText);
    setBios(
      Object.fromEntries(next.employees.map((item) => [item.id, item.aboutBio])),
    );
  };

  const handleVisibleToggle = async (visible: boolean) => {
    setMessage("");
    const previous = data;
    if (previous) {
      setData({ ...previous, aboutVisible: visible });
    }
    const result = await setAboutPageVisible(visible);
    if (!result.ok) {
      if (previous) setData(previous);
      setMessage(result.error);
      return;
    }
    applyData(result.data);
  };

  const handleTeamVisibleToggle = async (visible: boolean) => {
    setMessage("");
    const previous = data;
    if (previous) {
      setData({ ...previous, aboutTeamVisible: visible });
    }
    const result = await setAboutTeamVisible(visible);
    if (!result.ok) {
      if (previous) setData(previous);
      setMessage(result.error);
      return;
    }
    applyData(result.data);
  };

  const handleSaveText = async () => {
    setMessage("");
    const result = await saveAboutText(aboutText);
    if (!result.ok) {
      setMessage(result.error);
      return false;
    }
    applyData(result.data);
    setEditingText(false);
    return true;
  };

  const handleUploadGallery = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setMessage("");
    try {
      const formData = new FormData();
      formData.set("file", file);
      const result = await uploadAboutImage(formData);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      applyData(result.data);
    } finally {
      setUploading(false);
      if (galleryInput.current) galleryInput.current.value = "";
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    setMessage("");
    const result = await deleteAboutImage(imageId);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    applyData(result.data);
  };

  const handleSaveEmployee = async (employeeId: string) => {
    setMessage("");
    const result = await saveEmployeeAbout(employeeId, bios[employeeId] ?? "");
    if (!result.ok) {
      setMessage(result.error);
      return false;
    }
    applyData(result.data);
    return true;
  };

  const handleUploadPhoto = async (employeeId: string, file: File | null) => {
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
      applyData(result.data);
    } finally {
      setUploading(false);
      const input = photoInputs.current[employeeId];
      if (input) input.value = "";
    }
  };

  const handleClearPhoto = async (employeeId: string) => {
    setMessage("");
    const result = await clearEmployeeAboutPhoto(employeeId);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    applyData(result.data);
  };

  if (!data && loadError) {
    return (
      <AdminPageFrame title="O nama">
        <p className="rounded-xl border bg-surface border-danger/30 px-3 py-3 text-sm text-danger">
          {loadError}
        </p>
      </AdminPageFrame>
    );
  }

  const images = data?.images ?? [];
  const employees = data?.employees ?? [];

  return (
    <AdminPageFrame>
      <PendingLink
        href="/admin/podesavanja"
        className="mb-3 inline-block text-sm text-muted transition hover:text-accent-text"
      >
        ‹ Podešavanja
      </PendingLink>
      <h1 className="text-2xl font-semibold md:text-3xl">O nama</h1>
      <p className="mt-2 mb-6 text-sm text-muted">
        Slike lokala, tekst i tim za klijentsku stranicu.
      </p>
      {message ? (
        <p className="mb-4 rounded-xl border bg-surface border-danger/30 px-3 py-3 text-sm text-danger">
          {message}
        </p>
      ) : null}

      <div className="mb-8 flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-surface border-accent-muted/25 px-4 py-3 sm:px-5">
        <p className="min-w-0 text-sm font-medium text-foreground">
          Prikaži „O nama“ stranicu
        </p>
        <AccentSwitch
          checked={data?.aboutVisible !== false}
          label='Prikaži "O nama" stranicu'
          onChange={(checked) => void handleVisibleToggle(checked)}
        />
      </div>

      <div className="grid min-w-0 gap-8">
        <div className="min-w-0 overflow-hidden rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold">Slike lokala</h2>
              <p className="mt-1 text-sm text-muted">
                Do {MAX_ABOUT_IMAGES} fotografija salona.
              </p>
            </div>
            <button
              type="button"
              disabled={uploading || images.length >= MAX_ABOUT_IMAGES}
              onClick={() => galleryInput.current?.click()}
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20 disabled:opacity-50"
            >
              Dodaj sliku
            </button>
            <input
              ref={galleryInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/svg+xml"
              className="hidden"
              onChange={(event) =>
                void handleUploadGallery(event.target.files?.[0] ?? null)
              }
            />
          </div>
          {images.length === 0 ? (
            <p className="text-sm text-muted">Još nema slika.</p>
          ) : (
            <>
              <ul className="flex w-full min-w-0 gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-1 touch-pan-x [scrollbar-width:thin]">
                {images.map((image) => (
                  <li key={image.id} className="w-40 shrink-0">
                    <div className="overflow-hidden rounded-xl border border-accent-muted/20">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.url}
                        alt=""
                        className="h-28 w-full object-cover"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteImage(image.id)}
                      className="mt-1.5 w-full text-center text-sm text-danger transition hover:text-danger"
                    >
                      Obriši
                    </button>
                  </li>
                ))}
              </ul>
              {images.length > 2 ? (
                <p className="mt-2 text-xs text-muted">Prevuci za još slika</p>
              ) : null}
            </>
          )}
        </div>

        <div className="min-w-0 overflow-hidden rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-xl font-semibold">Tekst O nama</h2>
            <button
              type="button"
              onClick={() => {
                setEditingText((open) => !open);
                setAboutText(data?.aboutText ?? "");
              }}
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
            >
              {editingText ? "Zatvori" : "Izmeni"}
            </button>
          </div>
          {!editingText ? (
            <p className="min-w-0 whitespace-pre-wrap break-words text-sm text-muted">
              {data?.aboutText?.trim() || "Još nema teksta."}
            </p>
          ) : (
            <div className="grid min-w-0 gap-3">
              <textarea
                value={aboutText}
                onChange={(event) => setAboutText(event.target.value)}
                rows={6}
                maxLength={MAX_ABOUT_TEXT}
                className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 text-sm"
                placeholder="Napišite nešto o salonu..."
              />
              <p className="text-xs text-muted">
                {aboutText.length}/{MAX_ABOUT_TEXT}
              </p>
              <SaveButton
                onClick={handleSaveText}
                className="w-fit rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
              />
            </div>
          )}
        </div>

        <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-surface border-accent-muted/25 px-4 py-3 sm:px-5">
          <p className="min-w-0 text-sm font-medium text-foreground">
            Prikaži „Zaposleni“ deo
          </p>
          <AccentSwitch
            checked={data?.aboutTeamVisible !== false}
            label='Prikaži "Zaposleni" deo'
            onChange={(checked) => void handleTeamVisibleToggle(checked)}
          />
        </div>

        <div className="min-w-0 overflow-hidden rounded-xl border bg-surface border-accent-muted/25 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Zaposleni</h2>
              <p className="mt-1 text-sm text-muted">
                Fotografija i tekst za javnu stranicu. Imena menjate na stranici Zaposleni.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingEmployees((open) => !open)}
              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20"
            >
              {editingEmployees ? "Zatvori" : "Izmeni"}
            </button>
          </div>
          {employees.length === 0 ? (
            <p className="text-sm text-muted">Nema zaposlenih.</p>
          ) : (
            <ul className="grid gap-4">
              {employees.map((employee) => (
                <li
                  key={employee.id}
                  className="rounded-xl border bg-surface border-accent-muted/20 p-3"
                >
                  <div className="flex flex-wrap gap-4">
                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-accent-muted/30 bg-background">
                      {employee.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={employee.photoUrl}
                          alt={employee.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-muted">
                          Bez slike
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{employee.name}</p>
                      {!editingEmployees ? (
                        <p className="mt-1 min-w-0 whitespace-pre-wrap break-words text-sm text-muted">
                          {employee.aboutBio || "Još nema teksta."}
                        </p>
                      ) : (
                        <div className="mt-2 grid min-w-0 gap-2">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={uploading}
                              onClick={() =>
                                photoInputs.current[employee.id]?.click()
                              }
                              className="rounded-lg border border-accent-muted/40 px-3 py-1 text-sm transition hover:bg-accent-muted/20 disabled:opacity-50"
                            >
                              {employee.photoUrl ? "Zameni sliku" : "Dodaj sliku"}
                            </button>
                            {employee.photoUrl ? (
                              <button
                                type="button"
                                onClick={() => void handleClearPhoto(employee.id)}
                                className="rounded-lg border border-danger/40 px-3 py-1 text-sm hover:bg-danger/20"
                              >
                                Ukloni sliku
                              </button>
                            ) : null}
                            <input
                              ref={(node) => {
                                photoInputs.current[employee.id] = node;
                              }}
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/svg+xml"
                              className="hidden"
                              onChange={(event) =>
                                void handleUploadPhoto(
                                  employee.id,
                                  event.target.files?.[0] ?? null,
                                )
                              }
                            />
                          </div>
                          <textarea
                            value={bios[employee.id] ?? ""}
                            onChange={(event) =>
                              setBios((current) => ({
                                ...current,
                                [employee.id]: event.target.value,
                              }))
                            }
                            rows={3}
                            maxLength={MAX_ABOUT_BIO}
                            className="w-full min-w-0 rounded-xl border border-accent-muted/30 bg-background p-3 text-sm"
                            placeholder="O zaposlenom..."
                          />
                          <p className="text-xs text-muted">
                            {(bios[employee.id] ?? "").length}/{MAX_ABOUT_BIO}
                          </p>
                          <SaveButton
                            onClick={() => handleSaveEmployee(employee.id)}
                            className="w-fit rounded-full bg-accent px-6 py-3 font-medium text-on-accent transition hover:bg-accent-hover"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AdminPageFrame>
  );
}
