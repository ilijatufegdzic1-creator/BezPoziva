export type AdminNavItem = {
  href: string;
  label: string;
  shortLabel?: string;
  /** One line on what the page holds; shown in the „Više“ sheet. */
  description?: string;
  match?: (pathname: string) => boolean;
};

/** The picture before a link in the „Više“ sheet; every link there has to name one. */
export type AdminMoreIcon =
  | "staff"
  | "services"
  | "hours"
  | "promo"
  | "clients"
  | "stats"
  | "settings";

export type AdminMoreItem = AdminNavItem & { icon: AdminMoreIcon };

/** What the navigation shows next to a link without opening its page. */
export type AdminNavStatus = {
  /** "active": clients see it now; "paused": switched off; "expired": past its date. */
  promo: "active" | "paused" | "expired" | "none";
  /** Salon hours today, e.g. "Danas 09:00–17:00"; empty when unknown. */
  todayHours: string;
  /** More than one employee, so there is an employee's view worth showing. */
  hasTeam: boolean;
};

export const EMPTY_ADMIN_NAV_STATUS: AdminNavStatus = {
  promo: "none",
  todayHours: "",
  hasTeam: false,
};

const startsWith =
  (...prefixes: string[]) =>
  (pathname: string) =>
    prefixes.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );

export const ADMIN_HOME_HREF = "/admin";

export const ADMIN_PROMO_HREF = "/admin/promocije";
export const ADMIN_PENDING_HREF = "/admin/rezervacije";
export const ADMIN_EVENTS_HREF = "/admin/obavestenja";
export const ADMIN_HOURS_HREF = "/admin/radno-vreme";

/** Bottom bar on phones (the „Više“ button follows it) and the sidebar's top. */
export const ADMIN_BOTTOM_NAV: AdminNavItem[] = [
  {
    href: "/admin/termini",
    label: "Rezervisani termini",
    shortLabel: "Termini",
    match: startsWith("/admin/termini"),
  },
  {
    href: ADMIN_PENDING_HREF,
    label: "Čekaju potvrdu",
    shortLabel: "Čekaju",
    match: startsWith(ADMIN_PENDING_HREF),
  },
  {
    href: ADMIN_EVENTS_HREF,
    label: "Obaveštenja",
    match: startsWith(ADMIN_EVENTS_HREF),
  },
];

/** The „Više“ sheet on phones and the sidebar's second group. */
export const ADMIN_MORE_LINKS: AdminMoreItem[] = [
  {
    href: "/admin/zaposleni",
    label: "Zaposleni",
    icon: "staff",
    description: "Profili, usluge i termini zaposlenih",
    match: startsWith("/admin/zaposleni"),
  },
  {
    href: "/admin/usluge",
    label: "Usluge",
    icon: "services",
    description: "Cene, trajanje i tipovi usluga",
    match: startsWith("/admin/usluge"),
  },
  {
    href: ADMIN_HOURS_HREF,
    label: "Radno vreme",
    icon: "hours",
    description: "Salon, zaposleni, neradni dani",
    match: startsWith(ADMIN_HOURS_HREF),
  },
  {
    href: ADMIN_PROMO_HREF,
    label: "Promocije",
    icon: "promo",
    description: "Ponuda koju klijenti vide na sajtu",
    match: startsWith(ADMIN_PROMO_HREF),
  },
  {
    href: "/admin/klijenti",
    label: "Klijenti i lojalnost",
    icon: "clients",
    description: "Spisak klijenata i nagrade",
    match: startsWith("/admin/klijenti"),
  },
  {
    href: "/admin/statistika",
    label: "Statistika",
    icon: "stats",
    description: "Zarada i broj termina",
    match: startsWith("/admin/statistika"),
  },
  {
    href: "/admin/podesavanja",
    label: "Podešavanja",
    icon: "settings",
    description: "Izgled sajta, kontakt, pristup",
    match: startsWith("/admin/podesavanja", "/admin/o-nama"),
  },
];

/** Desktop sidebar: everything is visible, so there is no „Više“ there. */
export const ADMIN_NAV_GROUPS: { id: string; items: AdminNavItem[] }[] = [
  { id: "daily", items: ADMIN_BOTTOM_NAV },
  { id: "more", items: ADMIN_MORE_LINKS },
];

/** Public salon site — sidebar + Više sheet CTA. */
export const ADMIN_CLIENT_VIEW_LINK: AdminNavItem = {
  href: "/",
  label: "Kako klijent vidi",
  match: (pathname) => pathname === "/",
};

/** An employee's page as they see it; only for salons with a team. */
export const ADMIN_STAFF_VIEW_LABEL = "Kako zaposleni vidi";

export const ADMIN_WANT_SITE_LABEL = "Želim ovakav sajt";

/** The number on a link's badge: what waits for an answer, what is not seen yet. */
export const adminNavBadgeCount = (
  item: AdminNavItem,
  counts: { pendingCount: number; eventsCount: number },
) => {
  if (item.href === ADMIN_PENDING_HREF) return counts.pendingCount;
  if (item.href === ADMIN_EVENTS_HREF) return counts.eventsCount;
  return 0;
};

/** Short state shown at the right of a navigation row; null when there is none. */
export const adminNavStatusLabel = (
  item: AdminNavItem,
  status: AdminNavStatus,
): { text: string; tone: "on" | "quiet" } | null => {
  if (item.href === ADMIN_PROMO_HREF) {
    if (status.promo === "active") return { text: "Aktivna", tone: "on" };
    if (status.promo === "paused") return { text: "Isključena", tone: "quiet" };
    if (status.promo === "expired") return { text: "Istekla", tone: "quiet" };
    return null;
  }
  if (item.href === ADMIN_HOURS_HREF && status.todayHours) {
    return { text: status.todayHours, tone: "quiet" };
  }
  return null;
};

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
