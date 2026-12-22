import type { ReactNode } from "react";
import { preloadSalonFonts } from "@/app/site-fonts";
import { RootTheme } from "@/components/RootTheme";
import { fontCssVars } from "@/lib/fonts";
import type { SiteAppearance } from "@/lib/site-appearance";
import { themeCssVars } from "@/lib/theme";

/** One salon's colours and fonts around a page outside its main site. */
export function SalonFrame({
  appearance,
  children,
}: {
  appearance: SiteAppearance;
  children: ReactNode;
}) {
  preloadSalonFonts(appearance.headingFont, appearance.bodyFont);
  return (
    <div
      id="appearance-root"
      className="flex min-h-full flex-1 flex-col bg-[radial-gradient(circle_at_top_right,var(--glow)_0%,var(--background)_45%)]"
      style={{
        ...themeCssVars(appearance.theme),
        ...fontCssVars(appearance.headingFont, appearance.bodyFont),
      }}
    >
      <RootTheme theme={appearance.theme} />
      {children}
    </div>
  );
}
