import { reportError } from "@/lib/report-error";
import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/** What a salon lets the app decide about online bookings by itself. */
export type BookingAutomation = {
  /** „Uvek potvrdi“: a booking is confirmed at once, nobody has to answer. */
  autoConfirm: boolean;
  /**
   * „Zaposlenog biram sam“: with autoConfirm on, a booking made for "first
   * available" stays without an employee until the owner picks one. Off, the
   * app picks. It means nothing while autoConfirm is off.
   */
  manualStaffChoice: boolean;
};

export const BOOKING_AUTOMATION_OFF: BookingAutomation = {
  autoConfirm: false,
  manualStaffChoice: false,
};

/**
 * The salon's two switches, read fresh. A failed read counts as both off:
 * the salon then simply confirms by hand, as every salon did before.
 */
export const readBookingAutomation = async (
  supabase: AdminClient,
  workspaceId: string,
): Promise<BookingAutomation> => {
  const { data, error } = await supabase
    .from("site_settings")
    .select("auto_confirm, manual_staff_choice")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) {
    reportError("[booking automation] read", error.message);
    return BOOKING_AUTOMATION_OFF;
  }
  return {
    autoConfirm: data?.auto_confirm === true,
    manualStaffChoice: data?.manual_staff_choice === true,
  };
};
