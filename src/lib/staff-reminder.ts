/**
 * How long before a confirmed appointment that still has no employee the
 * owner is reminded on Telegram to pick one.
 */
export const STAFF_REMINDER_LEAD_MS = 2 * 60 * 60 * 1000;

/**
 * Whether that reminder should go out now: the start is within the lead and
 * still ahead. An appointment confirmed only after the reminder time
 * (booked, or moved by the client, less than two hours before it starts)
 * gets none: the message with the same buttons has just arrived.
 */
export const isStaffReminderDue = (input: {
  startMs: number;
  confirmedAtMs: number | null;
  nowMs: number;
}) => {
  if (!Number.isFinite(input.startMs)) return false;
  if (input.startMs <= input.nowMs) return false;
  const remindAt = input.startMs - STAFF_REMINDER_LEAD_MS;
  if (input.nowMs < remindAt) return false;
  if (input.confirmedAtMs !== null && input.confirmedAtMs > remindAt) return false;
  return true;
};
