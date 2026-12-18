"use server";

import { adminScope } from "@/lib/admin/scope";
import {
  readClosedDays,
  readSalonHours,
  readSiteAppearance,
} from "@/lib/admin/catalog";
import { EMPTY_ADMIN_NAV_STATUS, type AdminNavStatus } from "@/lib/admin-nav";
import { isClosedDay, todayInSalon, weekdayInSalon } from "@/lib/booking";

/** "09:00" as "9", "09:30" as "9:30": the row has little room. */
const shortTime = (value: string) => {
  const [hour, minute] = value.split(":");
  return minute === "00" ? String(Number(hour)) : `${Number(hour)}:${minute}`;
};

/** State the admin navigation shows beside its links (promotion, today's hours). */
export const getAdminNavStatus = async (): Promise<AdminNavStatus> => {
  try {
    const { workspaceId } = await adminScope();
    const [appearance, salonHours, closedDays] = await Promise.all([
      readSiteAppearance(workspaceId),
      readSalonHours(workspaceId),
      readClosedDays(workspaceId),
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
    };
  } catch {
    return EMPTY_ADMIN_NAV_STATUS;
  }
};
