import { describe, expect, it } from "vitest";
import {
  type BusyInterval,
  type Employee,
  type Service,
  getAvailableSlots,
  toDateTime,
} from "@/lib/booking";
import { dayWindow } from "@/lib/scheduling";

const employees = ["a", "b"].map((id) => ({
  id,
  name: id,
  photoPath: null,
  serviceIds: ["s"],
  hours: Array.from({ length: 7 }, (_, day) => ({
    day,
    enabled: true,
    start: "09:00",
    end: "17:00",
  })),
  timeOff: [],
})) as unknown as Employee[];

const busy = (staffId: string | null, day: string, from: string, minutes: number) => {
  const start = toDateTime(day, from);
  return {
    staffId,
    startTime: start.toISOString(),
    endTime: new Date(start.getTime() + minutes * 60_000).toISOString(),
    status: "confirmed",
  } as BusyInterval;
};

describe("dayWindow", () => {
  it("covers the day the clocks change", () => {
    const hours = (day: string) => {
      const { from, to } = dayWindow(day);
      return (new Date(to).getTime() - new Date(from).getTime()) / 3_600_000;
    };
    expect(hours("2027-03-27")).toBe(24);
    expect(hours("2027-03-28")).toBe(23);
    expect(hours("2027-10-31")).toBe(25);
  });

  it("holds everything that decides which slots of a day are free", () => {
    const day = "2027-03-28";
    const all = [
      busy("a", "2027-03-27", "10:00", 60),
      busy("a", day, "09:00", 90),
      busy("b", day, "10:00", 120),
      busy(null, day, "15:00", 60),
      busy("a", day, "16:30", 30),
      busy("b", "2027-03-29", "09:00", 480),
    ];
    const { from, to } = dayWindow(day);
    const only = all.filter(
      (item) =>
        new Date(item.endTime) > new Date(from) &&
        new Date(item.startTime) < new Date(to),
    );
    expect(only).toHaveLength(4);
    for (const staffId of [null, "a", "b"]) {
      const slots = (appointments: BusyInterval[]) =>
        getAvailableSlots({
          service: { id: "s", name: "s", duration: 45, price: "" } as Service,
          date: day,
          employees,
          appointments,
          staffId,
          closedDays: [],
          requiredServiceIds: ["s"],
        });
      expect(slots(all).length).toBeGreaterThan(0);
      expect(slots(only)).toEqual(slots(all));
    }
  });
});
