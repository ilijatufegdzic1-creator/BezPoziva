import { type Appointment, toDateTime } from "@/lib/booking";

/**
 * Local edits that mirror what a successful admin action did on the server,
 * so the calendar updates at once while a full reload runs in the background.
 */

export const withoutAppointment = (list: Appointment[], id: string) =>
  list.filter((item) => item.id !== id);

export const withMovedAppointment = (
  list: Appointment[],
  id: string,
  dateKey: string,
  slot: string,
  minutes?: number,
) =>
  list.map((item) => {
    if (item.id !== id) return item;
    const length =
      minutes !== undefined
        ? minutes * 60 * 1000
        : new Date(item.endTime).getTime() - new Date(item.startTime).getTime();
    const start = toDateTime(dateKey, slot);
    return {
      ...item,
      startTime: start.toISOString(),
      endTime: new Date(start.getTime() + length).toISOString(),
    };
  });

export const withResizedAppointment = (
  list: Appointment[],
  id: string,
  minutes: number,
) =>
  list.map((item) =>
    item.id === id
      ? {
          ...item,
          endTime: new Date(
            new Date(item.startTime).getTime() + minutes * 60 * 1000,
          ).toISOString(),
        }
      : item,
  );
