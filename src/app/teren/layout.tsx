import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { marketingBody, marketingHeading } from "@/app/site/marketing-fonts";
import { FieldLogout } from "@/components/site/FieldLogout";
import { TerenNav } from "@/components/teren/TerenNav";
import { countNewLeads } from "@/lib/business-data";
import { getFieldRole } from "@/lib/field-session";
import { marketingTheme } from "@/lib/marketing";
import { themeCssVars } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Teren",
  robots: { index: false, follow: false },
};

export default async function TerenLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const role = await getFieldRole();
  const newLeads = role === "owner" ? await countNewLeads() : 0;
  return (
    <div
      className={`${marketingHeading.variable} ${marketingBody.variable} flex min-h-dvh flex-col bg-[radial-gradient(circle_at_top,var(--glow)_0%,var(--background)_48%)] font-sans text-foreground`}
      style={
        {
          ...themeCssVars(marketingTheme),
          "--font-heading": "var(--font-fraunces)",
          "--font-body": "var(--font-marketing-body)",
        } as CSSProperties
      }
    >
      {role ? (
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-5 pt-4">
          {role === "owner" ? <TerenNav newLeads={newLeads} /> : <span />}
          <div className="shrink-0">
            <FieldLogout />
          </div>
        </div>
      ) : null}
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
