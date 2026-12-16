export type AdminNavItem = {
  href: string;
  label: string;
  shortLabel?: string;
  match?: (pathname: string) => boolean;
};

export type AdminNavGroup = {
  id: "ops" | "content" | "settings";
  label: string;
  items: AdminNavItem[];
};

const startsWith =
  (prefix: string) =>
  (pathname: string) =>
    pathname === prefix || pathname.startsWith(`${prefix}/`);

export const ADMIN_HOME_HREF = "/admin";

/** Desktop sidebar + shared IA groups. */
export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "ops",
    label: "Operacije",
    items: [
      {
        href: "/admin/termini",
        label: "Rezervisani termini",
        shortLabel: "Termini",
        match: startsWith("/admin/termini"),
      },
      {
        href: "/admin/rezervacije",
        label: "Čekaju potvrdu",
        shortLabel: "Čekaju",
        match: startsWith("/admin/rezervacije"),
      },
      {
        href: "/admin/statistika",
        label: "Statistika",
        match: startsWith("/admin/statistika"),
      },
      {
        href: "/admin/klijenti",
        label: "Klijenti i program lojalnosti",
        shortLabel: "Klijenti",
        match: startsWith("/admin/klijenti"),
      },
    ],
  },
  {
    id: "content",
    label: "Sadržaj sajta",
    items: [
      {
        href: "/admin/sajt",
        label: "Promocije i Izgled",
        match: startsWith("/admin/sajt"),
      },
      {
        href: "/admin/o-nama",
        label: "O nama",
        match: startsWith("/admin/o-nama"),
      },
    ],
  },
  {
    id: "settings",
    label: "Podešavanja",
    items: [
      {
        href: "/admin/podesavanja",
        label: "Podešavanja",
        match: startsWith("/admin/podesavanja"),
      },
    ],
  },
];

/** Bottom bar: Termini, Čekaju, Statistika, Klijenti (+ Više button in UI). */
export const ADMIN_BOTTOM_NAV: AdminNavItem[] = [
  {
    href: "/admin/termini",
    label: "Termini",
    match: startsWith("/admin/termini"),
  },
  {
    href: "/admin/rezervacije",
    label: "Čekaju",
    match: startsWith("/admin/rezervacije"),
  },
  {
    href: "/admin/statistika",
    label: "Statistika",
    match: startsWith("/admin/statistika"),
  },
  {
    href: "/admin/klijenti",
    label: "Klijenti",
    match: startsWith("/admin/klijenti"),
  },
];

/** Flat list for mobile „Više“ sheet. */
export const ADMIN_MORE_SHEET_LINKS: AdminNavItem[] = [
  {
    href: "/admin/sajt",
    label: "Promocije i Izgled",
    match: startsWith("/admin/sajt"),
  },
  {
    href: "/admin/o-nama",
    label: "O nama",
    match: startsWith("/admin/o-nama"),
  },
  {
    href: "/admin/podesavanja",
    label: "Podešavanja",
    match: startsWith("/admin/podesavanja"),
  },
];

/** Public salon site — sidebar + Više sheet CTA. */
export const ADMIN_CLIENT_VIEW_LINK: AdminNavItem = {
  href: "/",
  label: "Kako klijent vidi",
  match: (pathname) => pathname === "/",
};

export const ADMIN_WANT_SITE_LABEL = "Želim ovakav sajt";

export function adminPageTitle(pathname: string): string {
  if (pathname.startsWith("/admin/zaposleni/") && pathname.includes("/radno-vreme")) {
    return "Radno vreme";
  }
  if (pathname.startsWith("/admin/zaposleni/") && pathname.includes("/termini")) {
    return "Termini zaposlenog";
  }
  if (pathname.startsWith("/admin/usluge")) {
    return "Usluge";
  }
  for (const group of ADMIN_NAV_GROUPS) {
    for (const item of group.items) {
      if (!item.href.includes("#") && item.match?.(pathname)) {
        return item.shortLabel ?? item.label;
      }
    }
  }
  if (pathname === "/admin" || pathname.startsWith("/admin")) {
    return "Admin";
  }
  return "Admin";
}

export function isAdminNavActive(
  item: AdminNavItem,
  pathname: string,
  hash = "",
): boolean {
  if (item.href.includes("#")) {
    const [path, anchor] = item.href.split("#");
    if ((path || "/admin") !== pathname) return false;
    if (!anchor) return false;
    return hash.replace(/^#/, "") === anchor;
  }
  return item.match?.(pathname) ?? pathname === item.href;
}
