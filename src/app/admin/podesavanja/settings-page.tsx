"use client";

import Link from "next/link";
import { useTransition, type ReactNode } from "react";
import { logoutAdmin } from "@/app/admin/actions/session";
import type { SettingsAdminData } from "@/app/admin/actions/settings";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { PendingLink } from "@/components/PendingLink";
import {
  bookingRulesSummary,
  reviewSettingsSummary,
} from "@/lib/booking-rules";
import { staffPermissionsSummary } from "@/lib/staff-access";
import { clientReminderLabel } from "@/lib/client-reminder";

type Row = {
  href: string;
  label: string;
  detail: string;
  /** Extra at the right, before the arrow (the site's colours). */
  aside?: ReactNode;
};

const countLabel = (count: number, one: string, few: string, many: string) => {
  const last = count % 10;
  const teen = count % 100 >= 11 && count % 100 <= 14;
  if (last === 1 && !teen) return `${count} ${one}`;
  if (last >= 2 && last <= 4 && !teen) return `${count} ${few}`;
  return `${count} ${many}`;
};

function Group({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-medium tracking-[0.14em] text-muted">
        {title}
      </h2>
      <ul className="divide-y divide-accent-muted/15 overflow-hidden rounded-xl border border-accent-muted/25 bg-surface">
        {rows.map((row) => (
          <li key={row.label}>
            <PendingLink
              href={row.href}
              className="block px-4 py-3 transition hover:bg-accent-muted/10"
            >
              <span className="flex items-center gap-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{row.label}</span>
                  <span className="block truncate text-sm text-muted">
                    {row.detail}
                  </span>
                </span>
                {row.aside}
                <span aria-hidden className="shrink-0 text-muted">
                  ›
                </span>
              </span>
            </PendingLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SettingsPage({
  initial = null,
  loadError = "",
}: {
  initial?: SettingsAdminData | null;
  loadError?: string;
}) {
  const [loggingOut, startLogout] = useTransition();

  if (!initial) {
    return (
      <AdminPageFrame title="Podešavanja">
        <p className="rounded-xl border border-accent-muted/20 bg-surface p-4 text-sm text-danger">
          {loadError || "Greška pri učitavanju."}
        </p>
      </AdminPageFrame>
    );
  }

  const { contact, summary, access } = initial;
  const swatch = (color: string) =>
    color ? (
      <span
        aria-hidden
        className="size-4 shrink-0 rounded-full border border-accent-muted/40"
        style={{ backgroundColor: color }}
      />
    ) : null;

  const logout = () =>
    startLogout(async () => {
      await logoutAdmin();
      window.location.assign("/admin");
    });

  return (
    <AdminPageFrame title="Podešavanja">
      <div className="grid max-w-2xl gap-6">
        <Group
          title="SALON"
          rows={[
            {
              href: "/admin/podesavanja/opste",
              label: "Opšte informacije",
              detail:
                [contact.salonName, contact.contactPhone]
                  .filter(Boolean)
                  .join(" · ") || "Naziv, telefon, email, adresa",
            },
            {
              href: "/admin/usluge",
              label: "Usluge",
              detail:
                summary.services === 0
                  ? "Još nema usluga"
                  : [
                      countLabel(summary.services, "usluga", "usluge", "usluga"),
                      summary.categories > 0
                        ? countLabel(summary.categories, "tip", "tipa", "tipova")
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · "),
            },
          ]}
        />

        <Group
          title="SAJT"
          rows={[
            {
              href: "/admin/podesavanja/izgled",
              label: "Izgled",
              detail: "Boje, fontovi, početna slika",
              aside: (
                <span className="flex shrink-0 gap-1">
                  {swatch(summary.background)}
                  {swatch(summary.accent)}
                </span>
              ),
            },
            {
              href: "/admin/o-nama",
              label: "O nama",
              detail: [
                summary.aboutVisible ? "Prikazuje se" : "Sakrivena",
                summary.aboutImages > 0
                  ? countLabel(
                      summary.aboutImages,
                      "slika lokala",
                      "slike lokala",
                      "slika lokala",
                    )
                  : "bez slika lokala",
              ].join(" · "),
            },
          ]}
        />

        <Group
          title="TIM"
          rows={[
            {
              href: "/admin/podesavanja/zaposleni",
              label: "Zaposleni i pristup",
              detail: `Šta zaposleni vide i smeju: ${staffPermissionsSummary(initial.staffPermissions).toLowerCase()}`,
            },
          ]}
        />

        <Group
          title="KLIJENTI"
          rows={[
            {
              href: "/admin/podesavanja/podsetnik",
              label: "Podsetnik klijentima",
              detail: `Mejl: ${clientReminderLabel(initial.clientReminder).toLowerCase()}`,
            },
            {
              href: "/admin/podesavanja/zakazivanje",
              label: "Pravila zakazivanja",
              detail: bookingRulesSummary(initial.bookingRules),
            },
            {
              href: "/admin/podesavanja/ocene",
              label: "Ocene zaposlenih",
              detail: reviewSettingsSummary(initial.reviews),
            },
          ]}
        />

        {access ? (
          <Group
            title="PRISTUP I OBAVEŠTENJA"
            rows={[
              {
                href: "/admin/podesavanja/pristup",
                label: "Lozinka za admin",
                detail: "Promeni lozinku",
              },
              {
                href: "/admin/podesavanja/pristup",
                label: "Telegram obaveštenja",
                detail:
                  access.telegramChats > 0
                    ? `Povezano (${access.telegramChats})`
                    : "Nije povezano",
              },
            ]}
          />
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Link
            href="/"
            className="rounded-full border border-accent-muted/40 px-5 py-2.5 text-sm transition hover:border-accent"
          >
            Kako klijent vidi
          </Link>
          <button
            type="button"
            disabled={loggingOut}
            onClick={logout}
            className="rounded-full border border-accent-muted/40 px-5 py-2.5 text-sm text-muted transition hover:border-accent hover:text-foreground disabled:opacity-50"
          >
            Odjavi se
          </button>
        </div>

        {!initial.isOwner ? (
          <p className="text-sm text-accent-text">
            Slobodno radite izmene demo sajta :)
          </p>
        ) : null}
      </div>
    </AdminPageFrame>
  );
}
