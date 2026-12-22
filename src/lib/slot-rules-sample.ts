import {
  type Employee,
  type Service,
  getAvailableSlots,
  INITIAL_HOURS,
  toDateTime,
} from "@/lib/booking";
import type { SlotRules } from "@/lib/slot-rules";

/** Any fixed day does; it is never shown. */
const DAY = "2026-03-16";

export const SAMPLE_TAKEN = [
  { from: "09:00", to: "09:45" },
  { from: "13:00", to: "14:00" },
];

const SERVICES = [20, 45].map(
  (duration): Service => ({
    id: String(duration),
    name: "",
    duration,
    price: "",
    sortOrder: 0,
    category: "",
    details: "",
  }),
);

const EMPLOYEE: Employee = {
  id: "sample",
  name: "",
  serviceIds: SERVICES.map((service) => service.id),
  hours: INITIAL_HOURS.map((item) => ({
    ...item,
    enabled: true,
    start: "09:00",
    end: "17:00",
  })),
};

/** What a client would be offered on the example day in the settings. */
export const sampleSlots = (rules: SlotRules) =>
  getAvailableSlots({
    service: SERVICES[1],
    services: SERVICES,
    date: DAY,
    employees: [EMPLOYEE],
    appointments: SAMPLE_TAKEN.map(({ from, to }) => ({
      staffId: EMPLOYEE.id,
      startTime: toDateTime(DAY, from).toISOString(),
      endTime: toDateTime(DAY, to).toISOString(),
      status: "confirmed" as const,
    })),
    staffId: EMPLOYEE.id,
    // The example shows how a day fills up, not how early one has to book.
    rules: { ...rules, minNoticeMinutes: 0 },
    now: toDateTime(DAY, "00:00").getTime(),
  });
