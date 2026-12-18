import { themeCssVars, type ThemeColors } from "@/lib/theme";

// Theme values are colours and color-scheme keywords; anything else is left
// out so nothing can close the style element.
const SAFE_VALUE = /^[#a-zA-Z0-9(),.%\s-]+$/;

const declarations = (theme: ThemeColors) =>
  Object.entries(themeCssVars(theme))
    .map(([name, value]) => {
      const property = name.startsWith("--")
        ? name
        : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      const text = String(value);
      return SAFE_VALUE.test(text) ? `${property}:${text}` : null;
    })
    .filter(Boolean)
    .join(";");

/**
 * Puts the salon's colours on the document itself, not only on
 * #appearance-root. Phone browsers paint the status bar and the area around
 * their toolbars with the page background (Safari on iOS samples it), so
 * without this they showed the default cream behind a dark salon.
 *
 * `admin`: on phones the admin is drawn on the card colour, so the page
 * background follows it there; wide screens keep the page background.
 *
 * A plain style element, not a hoisted one, so it goes away with the layout
 * that rendered it when the visitor moves between the admin and the site.
 * `html:root` outranks the defaults in globals.css whatever the order.
 */
export function RootTheme({
  theme,
  variant = "site",
}: {
  theme: ThemeColors;
  variant?: "site" | "admin";
}) {
  const css =
    `html:root{${declarations(theme)}}` +
    (variant === "admin"
      ? "@media (max-width:63.999rem){html:root body{background:var(--surface)}}"
      : "");
  return <style>{css}</style>;
}

/** The same colours for the browser's own bars, where it reads theme-color. */
export const themeColorFor = (
  theme: ThemeColors,
  variant: "site" | "admin" = "site",
) =>
  variant === "admin"
    ? [
        { media: "(max-width: 63.999rem)", color: theme.surface },
        { media: "(min-width: 64rem)", color: theme.background },
      ]
    : theme.background;
