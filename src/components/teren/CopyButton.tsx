"use client";

import { useState } from "react";
import { ghostButtonClass } from "@/components/teren/ui";

export function CopyButton({
  text,
  label = "Kopiraj",
  className = ghostButtonClass,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          // No clipboard access (old browser, insecure page): the text is on
          // screen and can be selected by hand.
        }
      }}
    >
      {copied ? "Kopirano" : label}
    </button>
  );
}

/** The message that hands a finished site to its owner. */
export const handoverMessage = (input: {
  siteUrl: string;
  adminUrl: string;
  password: string;
  telegramUrl: string;
}) =>
  [
    "Vaš sajt je spreman.",
    "",
    `Sajt za klijente: ${input.siteUrl}`,
    `Admin: ${input.adminUrl}`,
    ...(input.password ? [`Lozinka: ${input.password}`] : []),
    ...(input.telegramUrl
      ? [
          "",
          "Da Vam obaveštenja o rezervacijama stižu na telefon, otvorite ovaj link i pritisnite Start:",
          input.telegramUrl,
        ]
      : []),
    "",
    "Link ka sajtu stavite u opis Instagram profila i pošaljite ga klijentima.",
  ].join("\n");
