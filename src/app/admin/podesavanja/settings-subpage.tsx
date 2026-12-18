import type { ReactNode } from "react";
import { AdminPageFrame } from "@/components/AdminPageFrame";
import { PendingLink } from "@/components/PendingLink";

/** One section of „Podešavanja“ on a page of its own, with the way back. */
export function SettingsSubpage({
  title,
  subtitle,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <AdminPageFrame wide={wide}>
      <PendingLink
        href="/admin/podesavanja"
        className="mb-3 inline-block text-sm text-muted transition hover:text-accent-text"
      >
        ‹ Podešavanja
      </PendingLink>
      <h1 className="text-2xl font-semibold md:text-3xl">{title}</h1>
      {subtitle ? (
        <div className="mt-2 text-sm text-muted">{subtitle}</div>
      ) : null}
      <div className="mt-6">{children}</div>
    </AdminPageFrame>
  );
}

export function SettingsLoadError({ message }: { message?: string }) {
  return (
    <p className="rounded-xl border border-accent-muted/20 bg-surface p-4 text-sm text-danger">
      {message || "Greška pri učitavanju."}
    </p>
  );
}
