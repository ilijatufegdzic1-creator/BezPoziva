"use server";

import { getAdminNavPendingCount } from "@/app/admin/actions/appointments";
import { getAdminNavEventsCount } from "@/app/admin/actions/events";
import { adminScope } from "@/lib/admin/scope";
import { getEmployees, readClosedDays, readSalonHours } from "@/lib/admin/catalog";
import { reportError } from "@/lib/report-error";
import { fetchSiteAppearanceByWorkspace } from "@/lib/site-appearance";
import { EMPTY_ADMIN_NAV_STATUS, type AdminNavStatus } from "@/lib/admin-nav";
import { isClosedDay, todayInSalon, weekdayInSalon } from "@/lib/booking";

/** "09:00" as "9", "09:30" as "9:30": the row has little room. */
const shortTime = (value: string) => {
  const [hour, minute] = value.split(":");
  return minute === "00" ? String(Number(hour)) : `${Number(hour)}:${minute}`;
};

/** State the admin navigation shows beside its links (promotion, today's hours, a team). */
export const getAdminNavStatus = async (): Promise<AdminNavStatus> => {
  try {
    const { workspaceId } = await adminScope();
    const [appearance, salonHours, closedDays, employees] = await Promise.all([
      // The cached site settings the layout already reads: every admin write
      // to them expires the cache, so the promotion mark stays current.
      fetchSiteAppearanceByWorkspace(workspaceId),
      readSalonHours(workspaceId),
      readClosedDays(workspaceId),
      getEmployees(workspaceId),
    ]);
    const today = todayInSalon();
    const hours = salonHours.find((item) => item.day === weekdayInSalon(today));
    const open = Boolean(hours?.enabled) && !isClosedDay(today, closedDays);
    return {
      promo: appearance.promoActive
        ? "active"
        : !appearance.hasPromo
          ? "none"
          : appearance.promoPaused
            ? "paused"
            : "expired",
      todayHours:
        open && hours
          ? `Danas ${shortTime(hours.start)}–${shortTime(hours.end)}`
          : "Danas zatvoreno",
      hasTeam: employees.length > 1,
    };
  } catch (error) {
    reportError("[admin nav] status", error);
    return EMPTY_ADMIN_NAV_STATUS;
  }
};

/** The two numbers in the navigation, read again when the admin is reopened. */
export const getAdminNavCounts = async () => {
  const [pendingCount, eventsCount] = await Promise.all([
    getAdminNavPendingCount(),
    getAdminNavEventsCount(),
  ]);
  return { pendingCount, eventsCount };
};
