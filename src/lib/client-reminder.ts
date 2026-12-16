/** When a client gets an email reminder before a confirmed appointment. */
export type ClientReminder = "off" | "2h" | "24h";

export const CLIENT_REMINDER_DEFAULT: ClientReminder = "24h";

/** In the order the settings page offers them. */
export const CLIENT_REMINDER_OPTIONS: readonly {
  value: ClientReminder;
  label: string;
}[] = [
  { value: "24h", label: "24h pre termina" },
  { value: "2h", label: "2h pre termina" },
  { value: "off", label: "Bez podsetnika" },
];

export const clientReminderLabel = (value: ClientReminder) =>
  CLIENT_REMINDER_OPTIONS.find((option) => option.value === value)?.label ?? "";

export const parseClientReminder = (value: unknown): ClientReminder =>
  value === "off" || value === "2h" || value === "24h"
    ? value
    : CLIENT_REMINDER_DEFAULT;

const HOUR_MS = 60 * 60 * 1000;

export const clientReminderLeadMs = (value: ClientReminder) => {
  if (value === "24h") return 24 * HOUR_MS;
  if (value === "2h") return 2 * HOUR_MS;
  return 0;
};

/** The longest lead any salon can pick: how far ahead the sender looks. */
export const CLIENT_REMINDER_MAX_LEAD_MS = 24 * HOUR_MS;

/**
 * Whether a confirmed appointment's reminder should go out now: its start is
 * within the salon's lead and still ahead. One confirmed only after the
 * reminder time (confirmedAt later than start minus lead) gets none: the
 * confirmation email has just told the client the same thing.
 */
export const isClientReminderDue = (input: {
  setting: ClientReminder;
  startMs: number;
  confirmedAtMs: number | null;
  nowMs: number;
}) => {
  const lead = clientReminderLeadMs(input.setting);
  if (lead <= 0) return false;
  if (!Number.isFinite(input.startMs)) return false;
  if (input.startMs <= input.nowMs) return false;
  const remindAt = input.startMs - lead;
  if (input.nowMs < remindAt) return false;
  if (input.confirmedAtMs !== null && input.confirmedAtMs > remindAt) return false;
  return true;
};
