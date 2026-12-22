import type { Metadata } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Salon Demo",
  description: "Online zakazivanje za Salon Demo",
  applicationName: "Salon Demo",
  // Safari on an iPhone makes links out of phone numbers written as plain text
  // before React starts, and React then finds another page than it expects.
  formatDetection: { telephone: false },
  openGraph: {
    title: "Salon Demo",
    description: "Online zakazivanje za Salon Demo",
    type: "website",
    locale: "sr_RS",
  },
  twitter: {
    card: "summary_large_image",
    title: "Salon Demo",
    description: "Online zakazivanje za Salon Demo",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="sr" className="h-full antialiased" suppressHydrationWarning>
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        {children}
        {/* Real-visitor Core Web Vitals, reported to Vercel Speed Insights. */}
        <SpeedInsights />
      </body>
    </html>
  );
}
