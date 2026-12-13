import type { Metadata } from "next";
import { SiteContactForm } from "@/components/site/SiteContactForm";
import { BRAND_NAME } from "@/lib/marketing";

const title = `Kontakt | ${BRAND_NAME}`;
const description =
  "Javite nam se za sajt salona sa online zakazivanjem. Odgovaramo u najkraćem roku.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/kontakt" },
  openGraph: {
    title,
    description,
    type: "website",
    locale: "sr_RS",
    url: "/kontakt",
    siteName: BRAND_NAME,
  },
};

export default function KontaktPage() {
  const phone = process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim();

  return (
    <main className="flex-1 bg-background text-foreground">
      <div className="mx-auto w-full max-w-lg px-5 py-12 md:py-16">
        <h1 className="font-display text-3xl font-bold text-accent md:text-4xl">
          Kontakt
        </h1>
        <p className="mt-3 text-sm leading-relaxed">
          Popunite polja ispod i mi Vam se javljamo u najskorijem roku da se dogovorimo oko pretplate i izrade.
        </p>
        {phone ? (
          <p className="mt-4 text-sm">
            <a
              className="text-accent hover:text-accent-hover"
              href={`tel:${phone.replace(/[^\d+]/g, "")}`}
            >
              {phone}
            </a>
          </p>
        ) : null}
        <div className="mt-8">
          <SiteContactForm />
        </div>
      </div>
    </main>
  );
}
